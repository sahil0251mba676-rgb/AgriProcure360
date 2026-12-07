import { GoogleGenAI } from '@google/genai';
import { getDb } from './db.ts';
import { getDashboardSummary } from './erpService.ts';

function getGenAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildLiveErpContextSnapshot() {
  const db = getDb();
  const summary = getDashboardSummary();

  const stockByMaterial = db.materials.map((m) => {
    const qtyKg = db.batches
      .filter((b) => b.materialId === m.id && b.status === 'Available')
      .reduce((s, b) => s + b.qtyKg, 0);
    return {
      code: m.code,
      name: m.name,
      type: m.type,
      availableKg: qtyKg,
      minStockKg: m.minStockKg,
      isLowStock: qtyKg < m.minStockKg,
      standardPricePerKgInr: m.standardPricePerKgInr,
    };
  });

  const farmerPerformance = db.farmers.map((f) => {
    const orders = db.purchaseOrders.filter((p) => p.farmerId === f.id);
    const inspections = db.qualityInspections.filter((q) => q.farmerId === f.id);
    const totalQtyKg = orders.reduce((s, p) => s + p.qtyKg, 0);
    const totalValueInr = orders.reduce((s, p) => s + p.totalAmountInr, 0);
    const grades = inspections.map((q) => q.assignedGrade);
    const avgMoisture =
      inspections.length > 0
        ? Number(
            (inspections.reduce((s, q) => s + q.moisturePercent, 0) / inspections.length).toFixed(2)
          )
        : null;
    return {
      code: f.code,
      name: f.name,
      location: `${f.district}, ${f.state}`,
      orderCount: orders.length,
      totalQtyKg,
      totalValueInr,
      grades,
      avgMoisturePercent: avgMoisture,
    };
  });

  const procurementPriceHistory = db.purchaseOrders.map((po) => {
    const mat = db.materials.find((m) => m.id === po.materialId);
    return {
      docNumber: po.docNumber,
      date: po.date,
      type: po.poType,
      material: mat?.name ?? po.materialId,
      qtyKg: po.qtyKg,
      unitPricePerKgInr: po.unitPricePerKgInr,
      totalAmountInr: po.totalAmountInr,
      status: po.status,
    };
  });

  const expiringBatches = db.batches
    .filter((b) => b.status === 'Available')
    .map((b) => {
      const mat = db.materials.find((m) => m.id === b.materialId);
      const wh = db.warehouses.find((w) => w.id === b.warehouseId);
      return {
        batchNumber: b.batchNumber,
        material: mat?.name ?? b.materialId,
        warehouse: wh?.warehouseName ?? b.warehouseId,
        qtyKg: b.qtyKg,
        expiryDate: b.expiryDate,
        grade: b.grade,
      };
    });

  return {
    dataNotice:
      'Internal ERP dataset includes baseline Indian agricultural sample data plus live transactions posted in this session.',
    currency: 'INR',
    units: 'KG, Quintal (100 KG), Metric Ton (1000 KG)',
    kpis: summary,
    stockByMaterial,
    crops: db.crops,
    farmerPerformance,
    procurementPriceHistory,
    expiringBatches,
    openProductionOrders: db.productionOrders.filter((p) => p.status !== 'Completed'),
    pendingInvoices: db.invoices.filter((i) => !i.isReversed && i.status !== 'Paid'),
  };
}

export async function askAgriBot(
  prompt: string,
  history: { role: 'user' | 'model'; text: string }[] = []
): Promise<{ reply: string; model: string }> {
  if (!prompt || !prompt.trim()) {
    throw new Error('Prompt cannot be empty.');
  }

  const ai = getGenAiClient();
  const erpSnapshot = buildLiveErpContextSnapshot();

  const systemInstruction = `You are AgriBot, the embedded enterprise AI analyst for AgriProcure 360 (an SAP S/4HANA-inspired Indian Agricultural ERP).

CRITICAL RULES:
1. Base all numerical answers, inventory counts, farmer performance, price trends, and procurement forecasts strictly on the LIVE ERP DATA SNAPSHOT provided below.
2. Clearly label baseline/seeded records as "ERP sample/baseline data" and never invent or fabricate live external mandi/commodity market prices. If the user asks about live external market prices not present in the ERP records, explicitly state that live external mandi prices are not connected and reference only the internal ERP procurement rates & MSP benchmarks in Crop Master.
3. Express Indian currency in INR (₹) using readable formatting (e.g., ₹11,90,000) and mention quantities in KG / Quintal / MT where helpful.
4. Be concise, structured, and actionable for procurement officers, warehouse managers, and finance controllers.

LIVE ERP DATA SNAPSHOT (JSON):
${JSON.stringify(erpSnapshot, null, 2)}`;

  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: prompt.trim() }],
    },
  ];

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction,
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('AgriBot returned an empty response.');
  }
  return { reply, model: 'gemini-4-hydrogen' };
}

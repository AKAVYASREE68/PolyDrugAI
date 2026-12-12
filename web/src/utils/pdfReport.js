import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function generatePredictionPdf(predictionEntry, researcherName = 'Researcher') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { title, modelName, formulation, response, createdAtIso } = predictionEntry;

  // Header band
  doc.setFillColor(6, 13, 26);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(18);
  doc.text('PolyDrug AI – Controlled Drug Release Report', 14, 15);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9.5);
  doc.text(
    `Title: ${title || 'PLGA Microparticle Release Prediction'}   |   Model: ${modelName}`,
    14,
    22
  );
  doc.text(
    `Researcher: ${researcherName}   |   Generated: ${new Date(createdAtIso || Date.now()).toLocaleString()}`,
    14,
    27
  );

  // Model Card Summary
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text('1. Model & Scientific Domain Summary', 14, 42);
  doc.setFontSize(9.5);
  const modelInfo = response?.model_info || {};
  doc.text(
    `Algorithm: ${modelInfo.algorithm || modelName}  |  Reported Hold-out MAE: ${modelInfo.reported_test_mae ?? 'N/A'}  |  RMSE: ${modelInfo.reported_test_rmse ?? 'N/A'}`,
    14,
    48
  );
  doc.text(
    'Domain: PLGA microparticles cumulative release fraction (0-1) at Time > 1.0 day (Ablation C).',
    14,
    54
  );

  // Descriptor Table
  doc.setFontSize(12);
  doc.text('2. Formulation Descriptors & PK Parameters', 14, 64);

  const f = formulation || {};
  const descriptorRows = [
    ['Drug MW (g/mol)', f.Drug_MW, 'Polymer MW (kDa)', f.Polymer_MW],
    ['Drug TPSA', f.Drug_TPSA, 'LA:GA Ratio', f.LA_GA],
    ['Heteroatoms', f.Number_of_Heteroatoms, 'Drug/Polymer Ratio', f.Initial_Drug_to_Polymer_Ratio],
    ['Drug LogP', f.Drug_LogP, 'Particle Size (um)', f.Particle_Size],
    ['Drug Loading Cap.', f.Drug_Loading_Capacity, 'Encapsulation Eff. (%)', f.Drug_Encapsulation_Efficiency],
    ['Surfactant (%)', f.Surfactant_Percent, 'KP k / KP n', `${f.KP_k} / ${f.KP_n}`],
    ['KP R2', f.KP_r2, 'Weibull alpha / beta', `${f.Weibull_alpha} / ${f.Weibull_beta}`],
  ];

  autoTable(doc, {
    startY: 67,
    head: [['Parameter', 'Value', 'Parameter', 'Value']],
    body: descriptorRows,
    theme: 'grid',
    headStyles: { fillColor: [11, 22, 43], textColor: [34, 211, 238] },
    styles: { fontSize: 8.5 },
  });

  // Predicted Release Table
  const nextY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.text('3. Predicted Cumulative Release Trajectory', 14, nextY);

  const predRows = (response?.predictions || []).map((pt) => [
    pt.time_days.toFixed(2),
    pt.release_fraction_raw.toFixed(4),
    pt.release_fraction_clipped.toFixed(4),
    `${pt.release_percent.toFixed(2)}%`,
  ]);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Time (days)', 'Raw Fraction', 'Clipped Fraction [0-1]', 'Cumulative Release (%)']],
    body: predRows,
    theme: 'striped',
    headStyles: { fillColor: [11, 22, 43], textColor: [34, 211, 238] },
    styles: { fontSize: 8.5 },
  });

  // Warnings & Attribution
  const warnY = Math.min(doc.lastAutoTable.finalY + 10, 265);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const warningsText =
    response?.warnings?.length > 0
      ? `Warnings: ${response.warnings.join(' | ')}`
      : 'Warnings: None (inputs within observed PLGA training domain).';
  doc.text(doc.splitTextToSize(warningsText, 182), 14, warnY);
  doc.text(
    'Attribution: Original models from Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI.',
    14,
    285
  );

  return doc;
}

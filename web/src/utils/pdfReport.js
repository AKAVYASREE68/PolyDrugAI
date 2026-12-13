import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportPredictionCsv(predictionEntry) {
  if (!predictionEntry?.response?.predictions) return;
  const rows = [
    ['Time_Days', 'Raw_Release_Fraction', 'Clipped_Release_Fraction', 'Cumulative_Release_Percent'],
    ...[...predictionEntry.response.predictions]
      .sort((a, b) => Number(a.time_days) - Number(b.time_days))
      .map((pt) => [
        pt.time_days,
        pt.release_fraction_raw,
        pt.release_fraction_clipped,
        pt.release_percent,
      ]),
  ];
  const csvText = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = (predictionEntry.title || 'polydrug_prediction').replace(/[^a-zA-Z0-9_-]+/g, '_');
  a.download = `${safeName}_${predictionEntry.modelName || 'LightGBM'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function drawVectorReleasePlot(doc, predictions, startY) {
  if (!predictions?.length) return startY;
  const sorted = [...predictions].sort((a, b) => Number(a.time_days) - Number(b.time_days));
  const boxX = 14;
  const boxY = startY;
  const boxW = 182;
  const boxH = 44;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(boxX, boxY, boxW, boxH, 'FD');

  const padL = boxX + 14;
  const padR = boxX + boxW - 8;
  const padT = boxY + 6;
  const padB = boxY + boxH - 8;
  const plotW = padR - padL;
  const plotH = padB - padT;

  doc.setDrawColor(148, 163, 184);
  doc.line(padL, padT, padL, padB);
  doc.line(padL, padB, padR, padB);

  const minT = sorted[0].time_days;
  const maxT = Math.max(sorted[sorted.length - 1].time_days, minT + 1);

  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('100%', boxX + 2, padT + 2);
  doc.text('0%', boxX + 4, padB);
  doc.text(`${minT.toFixed(1)}d`, padL, boxY + boxH - 2);
  doc.text(`${maxT.toFixed(1)}d`, padR - 8, boxY + boxH - 2);

  const coords = sorted.map((pt) => {
    const x = padL + ((pt.time_days - minT) / (maxT - minT)) * plotW;
    const yFrac = Math.max(0, Math.min(1, pt.release_fraction_clipped));
    const y = padB - yFrac * plotH;
    return { x, y };
  });

  doc.setDrawColor(13, 148, 136);
  doc.setLineWidth(0.7);
  for (let i = 0; i < coords.length - 1; i += 1) {
    doc.line(coords[i].x, coords[i].y, coords[i + 1].x, coords[i + 1].y);
  }
  doc.setFillColor(2, 132, 199);
  coords.forEach((pt) => doc.circle(pt.x, pt.y, 0.9, 'F'));
  doc.setLineWidth(0.2);

  return boxY + boxH + 8;
}

export function generatePredictionPdf(predictionEntry, researcherName = 'Researcher') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { title, modelName, formulation, response, createdAtIso } = predictionEntry;

  // Header band
  doc.setFillColor(6, 13, 26);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(45, 212, 191);
  doc.setFontSize(17);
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
  doc.setFontSize(11.5);
  doc.text('1. Model & Scientific Domain Summary', 14, 41);
  doc.setFontSize(9);
  const modelInfo = response?.model_info || {};
  doc.text(
    `Algorithm: ${modelInfo.algorithm || modelName}  |  Hold-out MAE: ${modelInfo.reported_test_mae ?? 'N/A'}  |  RMSE: ${modelInfo.reported_test_rmse ?? 'N/A'}`,
    14,
    47
  );
  doc.text(
    'Domain: PLGA microparticles cumulative release fraction at Time > 1.0 day (Ablation C). Raw + clipped values preserved.',
    14,
    52.5
  );

  // Descriptor Table
  doc.setFontSize(11.5);
  doc.text('2. Formulation Descriptors & PK Parameters', 14, 61);

  const f = formulation || {};
  const descriptorRows = [
    ['Drug MW (g/mol)', f.Drug_MW, 'Polymer MW (kDa)', f.Polymer_MW],
    ['Drug TPSA (A2)', f.Drug_TPSA, 'LA:GA Ratio', f.LA_GA],
    ['Heteroatoms', f.Number_of_Heteroatoms, 'Drug/Polymer Ratio', f.Initial_Drug_to_Polymer_Ratio],
    ['Drug LogP', f.Drug_LogP, 'Particle Size (um)', f.Particle_Size],
    ['Drug Loading Cap.', f.Drug_Loading_Capacity, 'Encapsulation Eff. (%)', f.Drug_Encapsulation_Efficiency],
    ['Surfactant (%)', f.Surfactant_Percent, 'KP k / KP n', `${f.KP_k} / ${f.KP_n}`],
    ['KP R2', f.KP_r2, 'Weibull alpha / beta', `${f.Weibull_alpha} / ${f.Weibull_beta}`],
  ];

  autoTable(doc, {
    startY: 64,
    head: [['Parameter', 'Value', 'Parameter', 'Value']],
    body: descriptorRows,
    theme: 'grid',
    headStyles: { fillColor: [11, 22, 43], textColor: [45, 212, 191] },
    styles: { fontSize: 8 },
  });

  // Vector Release Trajectory Plot
  let cursorY = doc.lastAutoTable.finalY + 7;
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Release Trajectory Profile (Clipped 0–1)', 14, cursorY);
  cursorY = drawVectorReleasePlot(doc, response?.predictions || [], cursorY + 3);

  // Predicted Release Table
  doc.setFontSize(11.5);
  doc.text('4. Predicted Cumulative Release Values', 14, cursorY);

  const predRows = [...(response?.predictions || [])]
    .sort((a, b) => Number(a.time_days) - Number(b.time_days))
    .map((pt) => [
      pt.time_days.toFixed(2),
      pt.release_fraction_raw.toFixed(4),
      pt.release_fraction_clipped.toFixed(4),
      `${pt.release_percent.toFixed(2)}%`,
    ]);

  autoTable(doc, {
    startY: cursorY + 3,
    head: [['Time (days)', 'Raw Fraction', 'Clipped Fraction [0-1]', 'Cumulative Release (%)']],
    body: predRows,
    theme: 'striped',
    headStyles: { fillColor: [11, 22, 43], textColor: [45, 212, 191] },
    styles: { fontSize: 8 },
  });

  // Warnings & Attribution
  const warnY = Math.min(doc.lastAutoTable.finalY + 8, 266);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const warningsText =
    response?.warnings?.length > 0
      ? `Warnings: ${response.warnings.join(' | ')}`
      : 'Warnings: None (inputs within observed PLGA training domain).';
  doc.text(doc.splitTextToSize(warningsText, 182), 14, warnY);
  doc.text(
    'Attribution: Original models preserved from Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI.',
    14,
    286
  );

  return doc;
}

// ==================== 新增：ARID水分平衡与多胁迫耦合可视化 ====================
// Paste this block near the end of index.html, after Chart.defaults config and before </script>.
// It uses Chart.js and the existing chart-container/card/formula styles.

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function scsRunoff(rain, rcn) {
  const s = 25400 / rcn - 254;
  if (rain > 0.2 * s) {
    return Math.pow(rain - 0.2 * s, 2) / (rain + 0.8 * s);
  }
  return 0;
}

function fTemp(tmean, tbase, topt) {
  if (tmean <= tbase) return 0;
  if (tmean < topt) return (tmean - tbase) / (topt - tbase);
  return 1;
}

function fHeat(tmax, maxT, extremeT) {
  if (tmax <= maxT) return 1;
  if (tmax >= extremeT) return 0;
  return Math.max(0, 1 - (tmax - maxT) / (extremeT - maxT));
}

function fWater(arid, sWater) {
  return Math.max(0, 1 - sWater * arid);
}

function fCO2(co2, co2Rue) {
  if (co2 >= 700) return 1 + co2Rue * 350 / 100;
  return Math.max(co2Rue * co2 * 0.01 + 1 - 0.01 * 350 * co2Rue, 1);
}

function generateAridStressDemoData() {
  const n = 120;
  const p = {
    awc: 0.13,       // available water capacity, mm/mm
    rzd: 400,        // root zone depth, mm
    ddc: 0.55,       // deep drainage coefficient
    rcn: 65,         // runoff curve number
    wuc: 0.096,      // water uptake coefficient used by ARID
    sWater: 1.35,    // crop sensitivity to ARID
    tbase: 8,
    topt: 30,
    maxT: 34,
    extremeT: 50,
    co2: 420,
    co2Rue: 0.08,
    rue: 1.55,
    fSolar: 0.75
  };

  const labels = [];
  const rain = [];
  const eto = [];
  const paw = [];
  const runoff = [];
  const drain = [];
  const arid = [];
  const actualT = [];
  const tempFactor = [];
  const heatFactor = [];
  const waterFactor = [];
  const co2Factor = [];
  const potentialBio = [];
  const actualBio = [];

  let soilW = p.awc * p.rzd;

  for (let i = 0; i < n; i++) {
    labels.push(i + 1);

    // synthetic but agronomically plausible daily weather path
    const tmax = 27 + 8 * Math.sin((i - 15) / 19) + (i > 70 && i < 92 ? 5 : 0);
    const tmin = 16 + 4 * Math.sin((i - 30) / 22);
    const tmean = (tmax + tmin) / 2;
    const srad = 17 + 5 * Math.sin((i - 10) / 16);
    const et0 = Math.max(1.2, 3.2 + 1.2 * Math.sin((i - 20) / 18) + (tmax > 34 ? 0.8 : 0));

    // rainfall pulses separated by dry spells
    let r = 0;
    if ([5, 6, 18, 32, 33, 58, 83, 84, 105].includes(i)) r = [10, 18, 6, 20, 8, 16, 7, 22, 9][[5, 6, 18, 32, 33, 58, 83, 84, 105].indexOf(i)];
    if (i > 38 && i < 55) r = 0;     // dry spell 1
    if (i > 88 && i < 103) r = 0;    // dry spell 2

    const ro = scsRunoff(r, p.rcn);
    const waterBeforeDrain = soilW + r - ro;
    const drainage = waterBeforeDrain / p.rzd > p.awc ? p.rzd * p.ddc * (waterBeforeDrain / p.rzd - p.awc) : 0;
    const waterAfterDrain = Math.max(0, waterBeforeDrain - drainage);
    const tActual = Math.min(p.wuc * waterAfterDrain, et0);
    soilW = Math.max(0, waterAfterDrain - tActual);

    const a = clamp01(1 - tActual / et0);
    const ft = fTemp(tmean, p.tbase, p.topt);
    const fh = fHeat(tmax, p.maxT, p.extremeT);
    const fw = fWater(a, p.sWater);
    const fc = fCO2(p.co2, p.co2Rue);

    const par = 0.5 * srad;
    const pot = 10 * p.rue * p.fSolar * srad * fc * ft;
    const act = pot * Math.min(fw, fh);

    rain.push(Number(r.toFixed(2)));
    eto.push(Number(et0.toFixed(2)));
    runoff.push(Number(ro.toFixed(2)));
    drain.push(Number(drainage.toFixed(2)));
    paw.push(Number(soilW.toFixed(2)));
    actualT.push(Number(tActual.toFixed(2)));
    arid.push(Number(a.toFixed(3)));
    tempFactor.push(Number(ft.toFixed(3)));
    heatFactor.push(Number(fh.toFixed(3)));
    waterFactor.push(Number(fw.toFixed(3)));
    co2Factor.push(Number(fc.toFixed(3)));
    potentialBio.push(Number(pot.toFixed(1)));
    actualBio.push(Number(act.toFixed(1)));
  }

  return {
    labels, rain, eto, paw, runoff, drain, arid, actualT,
    tempFactor, heatFactor, waterFactor, co2Factor,
    potentialBio, actualBio
  };
}

function renderAridStressModule() {
  const d = generateAridStressDemoData();
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: true,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top' },
      tooltip: { enabled: true }
    }
  };

  const aridCanvas = document.getElementById('aridBalanceChart');
  if (aridCanvas) {
    new Chart(aridCanvas, {
      data: {
        labels: d.labels,
        datasets: [
          { type: 'bar', label: 'Rain (mm)', data: d.rain, yAxisID: 'yRain', backgroundColor: 'rgba(33,150,243,0.28)', borderColor: '#2196f3', borderWidth: 1 },
          { type: 'line', label: 'ARID', data: d.arid, yAxisID: 'yARID', borderColor: '#d32f2f', backgroundColor: 'rgba(211,47,47,0.08)', borderWidth: 2, pointRadius: 0, tension: 0.25 },
          { type: 'line', label: 'PAW (mm)', data: d.paw, yAxisID: 'yPAW', borderColor: '#6d4c41', borderWidth: 2, pointRadius: 0, tension: 0.25 }
        ]
      },
      options: {
        ...commonOptions,
        scales: {
          yARID: { type: 'linear', position: 'left', min: 0, max: 1, title: { display: true, text: 'ARID (0-1)' } },
          yRain: { type: 'linear', position: 'right', title: { display: true, text: 'Rain (mm)' }, grid: { drawOnChartArea: false } },
          yPAW: { type: 'linear', position: 'right', display: false },
          x: { title: { display: true, text: 'Day after sowing' } }
        }
      }
    });
  }

  const stressCanvas = document.getElementById('stressCouplingChart');
  if (stressCanvas) {
    new Chart(stressCanvas, {
      type: 'line',
      data: {
        labels: d.labels,
        datasets: [
          { label: 'F_Temp', data: d.tempFactor, borderColor: '#ff9800', borderWidth: 2, pointRadius: 0, tension: 0.25 },
          { label: 'F_Heat', data: d.heatFactor, borderColor: '#e91e63', borderWidth: 2, pointRadius: 0, tension: 0.25 },
          { label: 'F_Water', data: d.waterFactor, borderColor: '#2196f3', borderWidth: 2, pointRadius: 0, tension: 0.25 },
          { label: 'F_CO2 (scaled)', data: d.co2Factor.map(v => Math.min(v, 1.15)), borderColor: '#4caf50', borderWidth: 2, pointRadius: 0, borderDash: [5, 4], tension: 0.25 }
        ]
      },
      options: {
        ...commonOptions,
        scales: {
          y: { min: 0, max: 1.2, title: { display: true, text: 'Stress / response factor' } },
          x: { title: { display: true, text: 'Day after sowing' } }
        }
      }
    });
  }

  const biomassCanvas = document.getElementById('biomassStressGateChart');
  if (biomassCanvas) {
    new Chart(biomassCanvas, {
      type: 'line',
      data: {
        labels: d.labels,
        datasets: [
          { label: 'Potential ΔBiomass without water/heat gate', data: d.potentialBio, borderColor: '#9e9e9e', borderWidth: 2, pointRadius: 0, borderDash: [6, 4], tension: 0.2 },
          { label: 'Actual ΔBiomass after min(F_Water,F_Heat)', data: d.actualBio, borderColor: '#2e7d32', backgroundColor: 'rgba(46,125,50,0.08)', borderWidth: 2.5, pointRadius: 0, tension: 0.2 }
        ]
      },
      options: {
        ...commonOptions,
        scales: {
          y: { title: { display: true, text: 'Daily biomass increment' }, beginAtZero: true },
          x: { title: { display: true, text: 'Day after sowing' } }
        }
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', renderAridStressModule);
// ===================================================================
// SPHF WASH Project dashboard - settings you may want to change
// ===================================================================
window.SPHF_CONFIG = {
  // The Excel workbook the dashboard reads. Replace this file in the
  // repository (same name, same sheet names and column headings) and push.
  excelFile: 'data/Topography_and_Drone_Payments.xlsx',

  // Sheet names inside the workbook
  sheets: {topography: 'Topography', drone: 'Drone', bank: 'Bank Records'},

  // District headquarters used to place map bubbles (approximate).
  // A district that appears in the workbook but not here is still counted,
  // it just has no bubble on the map. Division is optional.
  districts: {
    'Ghotki': {lat: 28.006, lon: 69.316, division: 'Sukkur Division', core: true},
    'Sukkur': {lat: 27.705, lon: 68.857, division: 'Sukkur Division', core: true},
    'Kashmore': {lat: 28.433, lon: 69.583, division: 'Larkana Division', core: true},
    'Hyderabad': {lat: 25.396, lon: 68.377, division: 'Hyderabad Division', core: true},
    'Thatta': {lat: 24.747, lon: 67.924, division: 'Hyderabad Division', core: true},
    'Umerkot': {lat: 25.361, lon: 69.736, division: 'Mirpurkhas Division', core: true},
    'Jacobabad': {lat: 28.281, lon: 68.438, division: 'Larkana Division'},
    'Shikarpur': {lat: 27.957, lon: 68.638, division: 'Larkana Division'},
    'Larkana': {lat: 27.559, lon: 68.212, division: 'Larkana Division'},
    'Kambar Shahdadkot': {lat: 27.586, lon: 68.001, division: 'Larkana Division'},
    'Khairpur': {lat: 27.529, lon: 68.762, division: 'Sukkur Division'},
    'Naushahro Feroze': {lat: 26.840, lon: 68.122, division: 'Shaheed Benazirabad Division'},
    'Shaheed Benazirabad': {lat: 26.244, lon: 68.410, division: 'Shaheed Benazirabad Division'},
    'Sanghar': {lat: 26.046, lon: 68.948, division: 'Shaheed Benazirabad Division'},
    'Dadu': {lat: 26.731, lon: 67.776, division: 'Hyderabad Division'},
    'Jamshoro': {lat: 25.432, lon: 68.281, division: 'Hyderabad Division'},
    'Matiari': {lat: 25.597, lon: 68.446, division: 'Hyderabad Division'},
    'Tando Allahyar': {lat: 25.460, lon: 68.717, division: 'Hyderabad Division'},
    'Tando Muhammad Khan': {lat: 25.123, lon: 68.535, division: 'Hyderabad Division'},
    'Badin': {lat: 24.656, lon: 68.837, division: 'Hyderabad Division'},
    'Sujawal': {lat: 24.606, lon: 68.072, division: 'Hyderabad Division'},
    'Mirpurkhas': {lat: 25.527, lon: 69.012, division: 'Mirpurkhas Division'},
    'Tharparkar': {lat: 24.735, lon: 69.797, division: 'Mirpurkhas Division'},
  },

  // Spelling variants in the workbook mapped to one district name
  districtAliases: {'kashmor': 'Kashmore', 'kandhkot': 'Kashmore', 'nawabshah': 'Shaheed Benazirabad', 'mirpur khas': 'Mirpurkhas', 'thar': 'Tharparkar', 'qambar shahdadkot': 'Kambar Shahdadkot'},
};

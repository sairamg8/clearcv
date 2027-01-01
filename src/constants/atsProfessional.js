export const ATS_PROFESSIONAL = 'ats-professional';

/**
 * `settings` with what ATS Professional's id alone prints written out: dates and places beside the title unless the
 * résumé says otherwise (utils/datePlacement.js), and no "Name · Page 2" line in the PDF (PdfRunningHeader). Both
 * are read here, and what keeps the look but not the id (a design saved from it) stores them.
 */
export const withPresetPrints = (settings) => (settings?.templatePreset === ATS_PROFESSIONAL
  ? { ...settings, datePlacement: settings.datePlacement || 'beside', runningHeader: false } : settings);

// The same layout for a new section, a design switch, a reset and a temporary download.
// Keep Show dates, Show location, hidden fields and hidden entries intact.
export function applicationSection(section) {
  const settings = { ...section.settings, columns: 1 };
  if (['experience', 'education', 'volunteering', 'custom'].includes(section.type)) settings.titleStyle = 'stacked';
  if (section.type === 'experience') Object.assign(settings, { titleOrder: 'role', groupRoles: false });
  if (section.type === 'skills') Object.assign(settings, { skillsStyle: 'inline', separator: 'colon' });
  return { ...section, settings };
}

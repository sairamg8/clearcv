export const ATS_PROFESSIONAL = 'ats-professional';

/**
 * `settings` with what ATS Professional's id alone prints written out: dates and places beside the title unless the
 * résumé says otherwise (utils/datePlacement.js), and no "Name · Page 2" line in the PDF (PdfRunningHeader). Both
 * are read here, and what keeps the look but not the id (a design saved from it) stores them.
 */
export const withPresetPrints = (settings) => (settings?.templatePreset === ATS_PROFESSIONAL
  ? { ...settings, datePlacement: settings.datePlacement || 'beside', runningHeader: false } : settings);

/**
 * The design id a new or reset section of a résumé with `settings` is laid out by (newSectionGrid): the one it is on,
 * and ATS Professional's where a design saved from it prints, which `runningHeader: false` tells: withPresetPrints
 * alone stores it. It stays on a résumé whose saved design was deleted, as the look does; an app design picked after
 * that is its own.
 */
export const sectionPreset = (settings) => {
  const id = settings?.templatePreset;
  return settings?.runningHeader === false && (!id || settings.myDesigns?.[id]) ? ATS_PROFESSIONAL : id;
};

// The same layout for a new section, a design switch, a reset and a temporary download.
// Keep Show dates, Show location, hidden fields and hidden entries intact.
export function applicationSection(section) {
  const settings = { ...section.settings, columns: 1 };
  if (['experience', 'education', 'volunteering', 'custom'].includes(section.type)) settings.titleStyle = 'stacked';
  if (section.type === 'experience') Object.assign(settings, { titleOrder: 'role', groupRoles: false });
  if (section.type === 'skills') Object.assign(settings, { skillsStyle: 'inline', separator: 'colon' });
  return { ...section, settings };
}

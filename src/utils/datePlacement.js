import { ATS_PROFESSIONAL } from '../constants/atsProfessional.js';

/**
 * Design → Dates → Place: do an entry's dates and place print beside its title and second line ("Acme | Jan 2020 –
 * Present"), not at the right margin? pdfminer, which many résumé parsers read PDFs with, takes the flush-right dates of
 * short jobs for a column of their own and reads them after the last job (R3-004). ATS Professional prints them beside
 * unless the résumé says otherwise; every other look keeps the right margin.
 */
export const datesBeside = (settings) => (settings?.datePlacement ? settings.datePlacement === 'beside' : settings?.templatePreset === ATS_PROFESSIONAL);

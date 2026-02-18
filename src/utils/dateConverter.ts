/**
 * B.S. (Bikram Sambat) to A.D. (Anno Domini) date conversion
 * Uses @remotemerge/nepali-date-converter library for accurate conversions
 * that match Hamro Patro's date converter (https://www.hamropatro.com/date-converter)
 */

import DateConverter from '@remotemerge/nepali-date-converter';

interface BSDate {
  year: number;
  month: number;
  day: number;
}

interface ADDate {
  year: number;
  month: number;
  day: number;
}

/**
 * Convert A.D. date to B.S. date
 * Uses the @remotemerge/nepali-date-converter library for accurate conversion
 * Supports dates from 1975 B.S. to 2099 B.S. (approximately 1918 A.D. to 2043 A.D.)
 * 
 * The library auto-detects AD dates (years 1918-2043) and converts them to BS format
 */
export function adToBs(adYear: number, adMonth: number, adDay: number): BSDate {
  try {
    // Format date as YYYY-MM-DD string for the converter
    // The library automatically detects this as AD date based on year range
    const adDateString = `${adYear}-${String(adMonth).padStart(2, '0')}-${String(adDay).padStart(2, '0')}`;
    
    // Use the DateConverter library for accurate conversion
    // The library auto-detects AD dates (1918-2043 range) and converts to BS
    const converter = new DateConverter(adDateString);
    const bsDate = converter.toBs();
    
    // The library returns { year, month, date, day }
    // Note: it uses 'date' for the day of month, not 'day' (which is day of week)
    return {
      year: bsDate.year,
      month: bsDate.month,
      day: bsDate.date, // Library uses 'date' property for day of month
    };
  } catch (error) {
    console.error('Error converting A.D. to B.S.:', error);
    throw new Error(`Failed to convert A.D. date ${adYear}-${adMonth}-${adDay} to B.S. date: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Convert B.S. date to A.D. date
 * Uses the @remotemerge/nepali-date-converter library for accurate conversion
 * 
 * The library auto-detects BS dates (years 1975-2099) and converts them to AD format
 */
export function bsToAd(bsYear: number, bsMonth: number, bsDay: number): ADDate {
  try {
    // Format date as YYYY-MM-DD string for the converter
    // The library automatically detects this as BS date based on year range
    const bsDateString = `${bsYear}-${String(bsMonth).padStart(2, '0')}-${String(bsDay).padStart(2, '0')}`;
    
    // Use the DateConverter library for accurate conversion
    // The library auto-detects BS dates (1975-2099 range) and converts to AD
    const converter = new DateConverter(bsDateString);
    const adDate = converter.toAd(); // Note: method is toAd(), not toAD()
    
    // The library returns { year, month, date, day }
    // Note: it uses 'date' for the day of month, not 'day' (which is day of week)
    return {
      year: adDate.year,
      month: adDate.month,
      day: adDate.date, // Library uses 'date' property for day of month
    };
  } catch (error) {
    console.error('Error converting B.S. to A.D.:', error);
    throw new Error(`Failed to convert B.S. date ${bsYear}-${bsMonth}-${bsDay} to A.D. date: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Format B.S. date as YYYY-MM-DD string
 */
export function formatBSDate(bs: BSDate): string {
  return `${bs.year}-${String(bs.month).padStart(2, '0')}-${String(bs.day).padStart(2, '0')}`;
}

/**
 * Format A.D. date as YYYY-MM-DD string
 */
export function formatADDate(ad: ADDate): string {
  return `${ad.year}-${String(ad.month).padStart(2, '0')}-${String(ad.day).padStart(2, '0')}`;
}

/**
 * Convert A.D. date string (YYYY-MM-DD) to B.S. date string
 */
export function convertADToBS(adDateString: string): string {
  const [year, month, day] = adDateString.split('-').map(Number);
  const bs = adToBs(year, month, day);
  return formatBSDate(bs);
}

/**
 * Convert B.S. date string (YYYY-MM-DD) to A.D. date string
 */
export function convertBSToAD(bsDateString: string): string {
  const [year, month, day] = bsDateString.split('-').map(Number);
  const ad = bsToAd(year, month, day);
  return formatADDate(ad);
}

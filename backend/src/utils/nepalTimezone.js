/**
 * Nepal timezone utilities
 * Nepal Standard Time (NPT) is UTC+5:45
 * 
 * This module provides functions to work with dates in Nepal timezone
 * to ensure consistent date calculations across the application.
 */

/**
 * Nepal timezone offset in milliseconds
 * Nepal Standard Time (NPT) is UTC+5:45 = 5 hours 45 minutes = 345 minutes = 20700000 ms
 */
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000; // 5:45 in milliseconds

/**
 * Get the current date/time in Nepal timezone
 * Nepal is UTC+5:45
 */
export function getNepalDate(date) {
  const d = date || new Date();
  // Convert UTC time to Nepal time by adding the offset
  const utcTime = d.getTime();
  const nepalTime = new Date(utcTime + NEPAL_OFFSET_MS);
  return nepalTime;
}

/**
 * Get the start of today in Nepal timezone (00:00:00)
 * Returns a Date object in UTC representing midnight in Nepal timezone
 * This can be used directly for database comparisons (dates are stored in UTC)
 */
export function getNepalTodayStart(date) {
  const d = date || new Date();
  const utcTime = d.getTime();
  
  // Convert to Nepal time
  const nepalTime = new Date(utcTime + NEPAL_OFFSET_MS);
  
  // Get the date components in Nepal timezone (using UTC methods since we've already offset)
  const nepalYear = nepalTime.getUTCFullYear();
  const nepalMonth = nepalTime.getUTCMonth();
  const nepalDay = nepalTime.getUTCDate();
  
  // Create a date for 00:00:00 in Nepal timezone (as if it were UTC)
  const nepalStart = new Date(Date.UTC(nepalYear, nepalMonth, nepalDay, 0, 0, 0, 0));
  
  // Convert back to UTC by subtracting the offset
  // This gives us the UTC time that corresponds to 00:00:00 in Nepal
  const utcStart = new Date(nepalStart.getTime() - NEPAL_OFFSET_MS);
  return utcStart;
}

/**
 * Get the end of today in Nepal timezone (23:59:59.999)
 * Returns a Date object in UTC representing end of day in Nepal timezone
 * This can be used directly for database comparisons (dates are stored in UTC)
 */
export function getNepalTodayEnd(date) {
  const d = date || new Date();
  const utcTime = d.getTime();
  
  // Convert to Nepal time
  const nepalTime = new Date(utcTime + NEPAL_OFFSET_MS);
  
  // Get the date components in Nepal timezone
  const nepalYear = nepalTime.getUTCFullYear();
  const nepalMonth = nepalTime.getUTCMonth();
  const nepalDay = nepalTime.getUTCDate();
  
  // Create a date for 23:59:59.999 in Nepal timezone (as if it were UTC)
  const nepalEnd = new Date(Date.UTC(nepalYear, nepalMonth, nepalDay, 23, 59, 59, 999));
  
  // Convert back to UTC by subtracting the offset
  const utcEnd = new Date(nepalEnd.getTime() - NEPAL_OFFSET_MS);
  return utcEnd;
}

/**
 * Get the start of a specific day in Nepal timezone
 * @param {Date} date - The date to get start of day for (defaults to today)
 * @param {number} daysAgo - Number of days ago (0 = today, 1 = yesterday, etc.)
 */
export function getNepalDayStart(date, daysAgo = 0) {
  const d = date || new Date();
  const targetDate = new Date(d);
  targetDate.setDate(targetDate.getDate() - daysAgo);
  return getNepalTodayStart(targetDate);
}

/**
 * Get the end of a specific day in Nepal timezone
 * @param {Date} date - The date to get end of day for (defaults to today)
 * @param {number} daysAgo - Number of days ago (0 = today, 1 = yesterday, etc.)
 */
export function getNepalDayEnd(date, daysAgo = 0) {
  const d = date || new Date();
  const targetDate = new Date(d);
  targetDate.setDate(targetDate.getDate() - daysAgo);
  return getNepalTodayEnd(targetDate);
}

/**
 * Get date string (YYYY-MM-DD) for a date in Nepal timezone
 */
export function getNepalDateString(date) {
  const nepalDate = getNepalDate(date);
  const year = nepalDate.getUTCFullYear();
  const month = String(nepalDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(nepalDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Check if a UTC date falls within today in Nepal timezone
 */
export function isTodayInNepal(utcDate) {
  const date = typeof utcDate === 'string' ? new Date(utcDate) : utcDate;
  const todayStart = getNepalTodayStart();
  const todayEnd = getNepalTodayEnd();
  return date >= todayStart && date <= todayEnd;
}

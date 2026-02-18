/**
 * Helper function to check if a field was updated and get styling classes
 */
export function isFieldUpdated(fieldName: string, updatedFields?: string[]): boolean {
  if (!updatedFields || updatedFields.length === 0) {
    return false;
  }
  return updatedFields.includes(fieldName);
}

/**
 * Get styling classes for updated fields (blue background)
 */
export function getUpdatedFieldClasses(fieldName: string, updatedFields?: string[]): string {
  if (isFieldUpdated(fieldName, updatedFields)) {
    return 'bg-blue-50 dark:bg-blue-950 border-l-4 border-blue-500 pl-3 py-1 rounded -ml-3';
  }
  return '';
}

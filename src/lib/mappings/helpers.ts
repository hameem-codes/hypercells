export function formatMatchMethod(method: string): string {
  switch (method) {
    case 'exact_gstin':
      return 'Exact supplier identifier match';
    case 'normalized_name':
      return 'Supplier name match';
    default:
      return 'No identifier match';
  }
}

export function formatMappingStatus(status: string): string {
  switch (status) {
    case 'confirmed_for_document':
      return 'Confirmed';
    case 'suggested':
      return 'Suggestion available';
    case 'no_mapping':
      return 'No mapping found';
    case 'identity_missing':
      return 'Missing supplier identity';
    default:
      return status;
  }
}

export function validateLedgerInput(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned) return 'Enter a target accounting ledger name.';
  if (cleaned.length > 255) return 'Ledger name must be 255 characters or fewer.';
  return null;
}

export function canConfirmMapping(params: {
  mappingStatus: string;
  ledgerInput: string;
  isDirty: boolean;
}): boolean {
  if (params.isDirty) return false;
  if (params.mappingStatus === 'identity_missing') return false;
  return validateLedgerInput(params.ledgerInput) === null;
}

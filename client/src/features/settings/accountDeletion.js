export function canConfirmAccountDeletion({ password, confirmation, deleting }) {
  return Boolean(password) && confirmation === "DELETE" && !deleting;
}

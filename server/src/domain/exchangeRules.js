export function validateExchangeRequest({ requesterId, ownerId, type, offeredBookId }) {
  if (String(requesterId) === String(ownerId)) {
    return 'You cannot request your own book.';
  }
  if (!['credits', 'swap'].includes(type)) {
    return 'Choose a credit exchange or a direct swap.';
  }
  if (type === 'swap' && !offeredBookId) {
    return 'Choose one of your available books to offer.';
  }
  if (type === 'credits' && offeredBookId) {
    return 'A credit exchange cannot include an offered book.';
  }
  return null;
}

export function canCompleteExchange({ status, requesterConfirmed, ownerConfirmed }) {
  return status === 'accepted' && Boolean(requesterConfirmed) && Boolean(ownerConfirmed);
}

export function canReserveCredits(available, required) {
  const balance = Number(available);
  const amount = Number(required);
  return Number.isSafeInteger(balance) && Number.isSafeInteger(amount) && amount > 0 && balance >= amount;
}

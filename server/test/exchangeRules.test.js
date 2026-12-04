import test from 'node:test';
import assert from 'node:assert/strict';
import { canCompleteExchange, canReserveCredits, validateExchangeRequest } from '../src/domain/exchangeRules.js';

test('exchange validation rejects self requests', () => {
  assert.equal(
    validateExchangeRequest({ requesterId: 7, ownerId: 7, type: 'credits' }),
    'You cannot request your own book.'
  );
});

test('swap requests require an offered listing and credit requests cannot include one', () => {
  assert.match(validateExchangeRequest({ requesterId: 1, ownerId: 2, type: 'swap' }), /Choose one/);
  assert.match(
    validateExchangeRequest({ requesterId: 1, ownerId: 2, type: 'credits', offeredBookId: 4 }),
    /cannot include/
  );
});

test('an exchange completes only when both sides confirm after acceptance', () => {
  assert.equal(canCompleteExchange({ status: 'accepted', requesterConfirmed: true, ownerConfirmed: true }), true);
  assert.equal(canCompleteExchange({ status: 'accepted', requesterConfirmed: true, ownerConfirmed: false }), false);
  assert.equal(canCompleteExchange({ status: 'pending', requesterConfirmed: true, ownerConfirmed: true }), false);
});

test('credit reservation never permits a negative wallet balance', () => {
  assert.equal(canReserveCredits(20, 20), true);
  assert.equal(canReserveCredits(19, 20), false);
  assert.equal(canReserveCredits(20, 0), false);
});

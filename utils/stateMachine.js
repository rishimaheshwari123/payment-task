const logger = require('./logger');
const { PaymentStates } = require('../models/Payment');

// Valid state transitions
const validTransitions = {
  [PaymentStates.PENDING]: [PaymentStates.PROCESSING, PaymentStates.FAILED],
  [PaymentStates.PROCESSING]: [PaymentStates.SUCCESS, PaymentStates.FAILED, PaymentStates.PENDING],
  [PaymentStates.SUCCESS]: [], // Terminal state
  [PaymentStates.FAILED]: [PaymentStates.PENDING], // Can retry
};

const canTransition = (currentState, newState) => {
  if (!validTransitions[currentState]) {
    logger.error(`Invalid current state: ${currentState}`);
    return false;
  }

  const allowed = validTransitions[currentState].includes(newState);
  
  if (!allowed) {
    logger.warn(`Invalid transition from ${currentState} to ${newState}`);
  }

  return allowed;
};

const isTerminalState = (state) => {
  return state === PaymentStates.SUCCESS;
};

const getValidNextStates = (currentState) => {
  return validTransitions[currentState] || [];
};

module.exports = {
  canTransition,
  isTerminalState,
  getValidNextStates,
};

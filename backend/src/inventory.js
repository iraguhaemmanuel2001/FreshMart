function canSell(stock, quantity) {
  return Number.isInteger(stock) && Number.isInteger(quantity) &&
    stock >= 0 && quantity > 0 && stock >= quantity;
}
module.exports = { canSell };

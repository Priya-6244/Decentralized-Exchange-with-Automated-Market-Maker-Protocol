
# DEX AMM Project

## Overview
This project implements a simplified Uniswap V2–style Automated Market Maker (AMM) DEX.

## Features
- Liquidity provision & removal
- LP token accounting
- Token swaps using x*y=k
- 0.3% trading fee
- Fee accumulation for LPs

## Architecture
Single DEX contract managing reserves and LP accounting.

## Mathematical Implementation
### Constant Product Formula
x * y = k

### Fee Calculation
997 / 1000 of input is used in swaps.

### LP Token Minting
Initial: sqrt(amountA * amountB)
Subsequent: proportional to reserves.

## Setup Instructions
### Docker
docker-compose up -d
docker-compose exec app npm test

### Local
npm install
npm test

## Contract Addresses
Not deployed (local only)

## Known Limitations
- Single trading pair
- No slippage protection

## Security Considerations
- ReentrancyGuard
- SafeERC20
- Input validation

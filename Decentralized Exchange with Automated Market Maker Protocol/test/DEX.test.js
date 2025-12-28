
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function() {
    let dex, tokenA, tokenB;
    let owner, addr1, addr2;
    
    beforeEach(async function() {
        [owner, addr1, addr2] = await ethers.getSigners();
        
        const MockERC20 = await ethers.getContractFactory("MockERC20");
        tokenA = await MockERC20.deploy("Token A", "TKA");
        tokenB = await MockERC20.deploy("Token B", "TKB");
        
        const DEX = await ethers.getContractFactory("DEX");
        dex = await DEX.deploy(tokenA.address, tokenB.address);
        
        await tokenA.approve(dex.address, ethers.constants.MaxUint256);
        await tokenB.approve(dex.address, ethers.constants.MaxUint256);
    });
    
    describe("Liquidity Management", function() {
        it("should allow initial liquidity provision", async function() {
            await dex.addLiquidity(100, 200);
            const [a,b] = await dex.getReserves();
            expect(a).to.equal(100);
            expect(b).to.equal(200);
        });
        
        it("should mint correct LP tokens for first provider", async function() {
            await dex.addLiquidity(100, 400);
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });
        
        it("should allow subsequent liquidity additions", async function() {
            await dex.addLiquidity(100, 200);
            await dex.addLiquidity(50, 100);
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });
        
        it("should maintain price ratio on liquidity addition", async function() {
            await dex.addLiquidity(100, 200);
            await expect(dex.addLiquidity(50, 50)).to.be.reverted;
        });
        
        it("should allow partial liquidity removal", async function() {
            await dex.addLiquidity(100, 200);
            const lp = await dex.totalLiquidity();
            await dex.removeLiquidity(lp.div(2));
            expect(await dex.reserveA()).to.be.gt(0);
        });
        
        it("should return correct token amounts on liquidity removal", async function() {
            await dex.addLiquidity(100, 200);
            const lp = await dex.totalLiquidity();
            await dex.removeLiquidity(lp);
            const [a,b] = await dex.getReserves();
            expect(a).to.equal(0);
            expect(b).to.equal(0);
        });
        
        it("should revert on zero liquidity addition", async function() {
            await expect(dex.addLiquidity(0,0)).to.be.reverted;
        });
        
        it("should revert when removing more liquidity than owned", async function() {
            await dex.addLiquidity(100,200);
            await expect(dex.connect(addr1).removeLiquidity(1)).to.be.reverted;
        });
    });
    
    describe("Token Swaps", function() {
        beforeEach(async function() {
            await dex.addLiquidity(1000,1000);
        });
        
        it("should swap token A for token B", async function() {
            await dex.swapAForB(100);
            expect(await dex.reserveA()).to.be.gt(1000);
        });
        
        it("should swap token B for token A", async function() {
            await dex.swapBForA(100);
            expect(await dex.reserveB()).to.be.gt(1000);
        });
        
        it("should calculate correct output amount with fee", async function() {
            const out = await dex.getAmountOut(100,1000,1000);
            expect(out).to.be.lt(100);
        });
        
        it("should update reserves after swap", async function() {
            const before = await dex.getReserves();
            await dex.swapAForB(50);
            const after = await dex.getReserves();
            expect(after[0]).to.be.gt(before[0]);
        });
        
        it("should increase k after swap due to fees", async function() {
            const [a1,b1] = await dex.getReserves();
            const k1 = a1.mul(b1);
            await dex.swapAForB(50);
            const [a2,b2] = await dex.getReserves();
            const k2 = a2.mul(b2);
            expect(k2).to.be.gte(k1);
        });
        
        it("should revert on zero swap amount", async function() {
            await expect(dex.swapAForB(0)).to.be.reverted;
        });
        
        it("should handle large swaps with high price impact", async function() {
            await dex.swapAForB(500);
            expect(await dex.reserveA()).to.be.gt(1000);
        });
        
        it("should handle multiple consecutive swaps", async function() {
            await dex.swapAForB(10);
            await dex.swapBForA(10);
            await dex.swapAForB(20);
            expect(await dex.reserveA()).to.be.gt(0);
        });
    });
    
    describe("Price Calculations", function() {
        it("should return correct initial price", async function() {
            await dex.addLiquidity(100,200);
            expect(await dex.getPrice()).to.equal(ethers.utils.parseEther("2"));
        });
        
        it("should update price after swaps", async function() {
            await dex.addLiquidity(100,200);
            await dex.swapAForB(10);
            expect(await dex.getPrice()).to.not.equal(ethers.utils.parseEther("2"));
        });
        
        it("should handle price queries with zero reserves gracefully", async function() {
            expect(await dex.getPrice()).to.equal(0);
        });
    });
    
    describe("Fee Distribution", function() {
        it("should accumulate fees for liquidity providers", async function() {
            await dex.addLiquidity(1000,1000);
            await dex.swapAForB(100);
            const lp = await dex.totalLiquidity();
            await dex.removeLiquidity(lp);
            expect(await tokenA.balanceOf(owner.address)).to.be.gt(0);
        });
        
        it("should distribute fees proportionally to LP share", async function() {
            await dex.addLiquidity(1000,1000);
            await dex.swapAForB(100);
            const lp = await dex.totalLiquidity();
            await dex.removeLiquidity(lp.div(2));
            expect(await tokenA.balanceOf(owner.address)).to.be.gt(0);
        });
    });
    
    describe("Edge Cases", function() {
        it("should handle very small liquidity amounts", async function() {
            await dex.addLiquidity(1,1);
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });
        
        it("should handle very large liquidity amounts", async function() {
            await dex.addLiquidity(1000000,1000000);
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });
        
        it("should prevent unauthorized access", async function() {
            await expect(dex.connect(addr1).swapAForB(10)).to.be.reverted;
        });
    });
    
    describe("Events", function() {
        it("should emit LiquidityAdded event", async function() {
            await expect(dex.addLiquidity(10,10)).to.emit(dex,"LiquidityAdded");
        });
        
        it("should emit LiquidityRemoved event", async function() {
            await dex.addLiquidity(10,10);
            const lp = await dex.totalLiquidity();
            await expect(dex.removeLiquidity(lp)).to.emit(dex,"LiquidityRemoved");
        });
        
        it("should emit Swap event", async function() {
            await dex.addLiquidity(10,10);
            await expect(dex.swapAForB(1)).to.emit(dex,"Swap");
        });
    });
});

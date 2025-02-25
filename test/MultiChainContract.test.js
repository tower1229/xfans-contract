const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MultiChainContract", function () {
  let multiChainContract;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    // Get test accounts
    [owner, addr1, addr2] = await ethers.getSigners();

    // Deploy contract
    const MultiChainContract = await ethers.getContractFactory(
      "MultiChainContract"
    );
    multiChainContract = await MultiChainContract.deploy("Hello, World!");
    await multiChainContract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("should set the correct owner", async function () {
      expect(await multiChainContract.owner()).to.equal(
        await owner.getAddress()
      );
    });

    it("should set the correct initial greeting", async function () {
      expect(await multiChainContract.greeting()).to.equal("Hello, World!");
    });
  });

  describe("Setting greeting", function () {
    it("owner should be able to set greeting", async function () {
      await multiChainContract.setGreeting("New Greeting");
      expect(await multiChainContract.greeting()).to.equal("New Greeting");
    });

    it("non-owner should not be able to set greeting", async function () {
      await expect(
        multiChainContract.connect(addr1).setGreeting("Unauthorized Greeting")
      ).to.be.reverted;
    });
  });

  describe("Setting value", function () {
    it("owner should be able to set value", async function () {
      await multiChainContract.setValue(42);
      expect(await multiChainContract.value()).to.equal(42);
    });

    it("non-owner should not be able to set value", async function () {
      await expect(multiChainContract.connect(addr1).setValue(100)).to.be
        .reverted;
    });
  });

  describe("Getting contract info", function () {
    it("should return correct contract information", async function () {
      await multiChainContract.setGreeting("Updated Greeting");
      await multiChainContract.setValue(123);

      const [greeting, value] = await multiChainContract.getContractInfo();
      expect(greeting).to.equal("Updated Greeting");
      expect(value).to.equal(123);
    });
  });
});

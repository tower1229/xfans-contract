const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PaymentContract", function () {
  let paymentContract;
  let mockOracle;
  let owner;
  let user;
  let merchant;
  let erc20Token;

  const productId = "product123";
  const productPrice = ethers.parseEther("0.1"); // 0.1 ETH

  beforeEach(async function () {
    // 获取测试账户
    [owner, user, merchant] = await ethers.getSigners();

    // 部署模拟ERC20代币
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    erc20Token = await MockERC20.deploy("Mock Token", "MTK");
    await erc20Token.waitForDeployment();

    // 部署模拟预言机
    const MockProductOracle = await ethers.getContractFactory(
      "MockProductOracle"
    );
    mockOracle = await MockProductOracle.deploy();
    await mockOracle.waitForDeployment();

    // 设置商品信息
    await mockOracle.setProductInfo(productId, productPrice, merchant.address);

    // 部署支付合约
    const PaymentContract = await ethers.getContractFactory("PaymentContract");
    paymentContract = await PaymentContract.deploy();
    await paymentContract.waitForDeployment();

    // 设置预言机地址
    await paymentContract.setProductOracle(await mockOracle.getAddress());

    // 给用户铸造一些代币
    await erc20Token.mint(user.address, ethers.parseEther("10"));
  });

  describe("基本功能", function () {
    it("应该正确设置预言机地址", async function () {
      const oracleAddress = await paymentContract.productOracle();
      expect(oracleAddress).to.equal(await mockOracle.getAddress());
    });

    it("非所有者不能设置预言机地址", async function () {
      await expect(
        paymentContract.connect(user).setProductOracle(ethers.ZeroAddress)
      ).to.be.reverted;
    });
  });

  describe("原生代币支付", function () {
    it("应该成功处理原生代币支付", async function () {
      // 使用原生代币支付
      await expect(
        paymentContract.connect(user).payWithNative(productId, {
          value: productPrice,
        })
      )
        .to.emit(paymentContract, "PaymentProcessed")
        .withArgs(
          ethers.ZeroAddress,
          user.address,
          merchant.address,
          productPrice,
          productId,
          true
        );

      // 检查商家余额是否增加
      // 注意：这里无法准确测试余额变化，因为还有gas费用
    });

    it("价格不匹配时应该退款", async function () {
      const wrongPrice = ethers.parseEther("0.2"); // 错误价格

      await expect(
        paymentContract.connect(user).payWithNative(productId, {
          value: wrongPrice,
        })
      )
        .to.emit(paymentContract, "PaymentRefunded")
        .withArgs(
          ethers.ZeroAddress,
          user.address,
          wrongPrice,
          productId,
          "Price mismatch"
        );
    });
  });

  describe("ERC20代币支付", function () {
    beforeEach(async function () {
      // 授权支付合约使用用户的代币
      await erc20Token
        .connect(user)
        .approve(await paymentContract.getAddress(), ethers.parseEther("10"));
    });

    it("应该成功处理ERC20代币支付", async function () {
      // 使用ERC20代币支付
      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(await erc20Token.getAddress(), productPrice, productId)
      )
        .to.emit(paymentContract, "PaymentProcessed")
        .withArgs(
          await erc20Token.getAddress(),
          user.address,
          merchant.address,
          productPrice,
          productId,
          true
        );

      // 检查商家的代币余额
      expect(await erc20Token.balanceOf(merchant.address)).to.equal(
        productPrice
      );
    });

    it("价格不匹配时应该退款", async function () {
      const wrongPrice = ethers.parseEther("0.2"); // 错误价格

      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(await erc20Token.getAddress(), wrongPrice, productId)
      )
        .to.emit(paymentContract, "PaymentRefunded")
        .withArgs(
          await erc20Token.getAddress(),
          user.address,
          wrongPrice,
          productId,
          "Price mismatch"
        );

      // 检查用户的代币余额没有变化
      expect(await erc20Token.balanceOf(user.address)).to.equal(
        ethers.parseEther("10")
      );
    });
  });

  describe("提款功能", function () {
    it("所有者应该能够提取原生代币", async function () {
      // 先向合约发送一些ETH
      await owner.sendTransaction({
        to: await paymentContract.getAddress(),
        value: ethers.parseEther("1"),
      });

      const withdrawAmount = ethers.parseEther("0.5");
      const initialBalance = await ethers.provider.getBalance(user.address);

      // 提取ETH
      await paymentContract.withdraw(
        ethers.ZeroAddress,
        user.address,
        withdrawAmount
      );

      // 检查用户余额是否增加
      const finalBalance = await ethers.provider.getBalance(user.address);
      expect(finalBalance - initialBalance).to.equal(withdrawAmount);
    });

    it("所有者应该能够提取ERC20代币", async function () {
      // 先向合约发送一些代币
      await erc20Token.mint(
        await paymentContract.getAddress(),
        ethers.parseEther("1")
      );

      const withdrawAmount = ethers.parseEther("0.5");

      // 提取代币
      await paymentContract.withdraw(
        await erc20Token.getAddress(),
        user.address,
        withdrawAmount
      );

      // 检查用户代币余额
      expect(await erc20Token.balanceOf(user.address)).to.equal(
        ethers.parseEther("10").add(withdrawAmount)
      );
    });

    it("非所有者不能提取资金", async function () {
      await expect(
        paymentContract
          .connect(user)
          .withdraw(ethers.ZeroAddress, user.address, ethers.parseEther("1"))
      ).to.be.reverted;
    });
  });
});

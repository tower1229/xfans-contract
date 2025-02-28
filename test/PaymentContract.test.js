const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PaymentContract", function () {
  let paymentContract;
  let owner;
  let user;
  let seller;
  let verifier;
  let erc20Token;
  let sellerShareBps = 80; // 卖家获得80%，平台获得20%
  let maxOrderAmount;
  let orderExpiration = 3600; // 1小时

  // 辅助函数：创建订单数据和签名
  async function createOrderAndSignature(
    orderId,
    amount,
    token,
    sellerAddress,
    timestamp,
    chainId
  ) {
    // 创建订单数据
    const orderData = ethers.AbiCoder.defaultAbiCoder().encode(
      ["bytes32", "uint256", "address", "address", "uint32", "uint64"],
      [orderId, amount, token, sellerAddress, timestamp, chainId]
    );

    // 创建消息哈希
    const messageHash = ethers.keccak256(orderData);

    // 创建以太坊签名消息
    const ethSignedMessageHash = ethers.hashMessage(
      ethers.getBytes(messageHash)
    );

    // 签名消息
    const signature = await verifier.signMessage(ethers.getBytes(messageHash));

    return { orderData, signature };
  }

  beforeEach(async function () {
    // 获取测试账户
    [owner, user, seller, verifier] = await ethers.getSigners();

    // 部署模拟ERC20代币
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    erc20Token = await MockERC20.deploy("Mock Token", "MTK");
    await erc20Token.waitForDeployment();

    // 设置最大订单金额
    maxOrderAmount = ethers.parseEther("1000"); // 1000个代币

    // 部署支付合约
    const PaymentContract = await ethers.getContractFactory("PaymentContract");
    paymentContract = await PaymentContract.deploy(
      verifier.address,
      sellerShareBps,
      maxOrderAmount
    );
    await paymentContract.waitForDeployment();

    // 给用户铸造一些代币
    await erc20Token.mint(user.address, ethers.parseEther("10"));

    // 授权支付合约使用用户的代币
    await erc20Token
      .connect(user)
      .approve(await paymentContract.getAddress(), ethers.parseEther("10"));
  });

  describe("基本功能", function () {
    it("应该正确设置初始参数", async function () {
      expect(await paymentContract.verifierAddress()).to.equal(
        verifier.address
      );
      expect(await paymentContract.sellerShareBps()).to.equal(sellerShareBps);
      expect(await paymentContract.maxOrderAmount()).to.equal(maxOrderAmount);
      expect(await paymentContract.orderExpiration()).to.equal(orderExpiration);
    });

    it("所有者应该能够更新验证者地址", async function () {
      await paymentContract.setVerifierAddress(user.address);
      expect(await paymentContract.verifierAddress()).to.equal(user.address);
    });

    it("所有者应该能够更新卖家分润比例", async function () {
      await paymentContract.setSellerShare(70);
      expect(await paymentContract.sellerShareBps()).to.equal(70);
    });

    it("所有者应该能够更新订单过期时间", async function () {
      await paymentContract.setOrderExpiration(7200);
      expect(await paymentContract.orderExpiration()).to.equal(7200);
    });

    it("所有者应该能够更新最大订单金额", async function () {
      await paymentContract.setMaxOrderAmount(ethers.parseEther("2000"));
      expect(await paymentContract.maxOrderAmount()).to.equal(
        ethers.parseEther("2000")
      );
    });

    it("非所有者不能更新关键参数", async function () {
      await expect(
        paymentContract.connect(user).setVerifierAddress(user.address)
      ).to.be.reverted;

      await expect(paymentContract.connect(user).setSellerShare(70)).to.be
        .reverted;

      await expect(paymentContract.connect(user).setOrderExpiration(7200)).to.be
        .reverted;

      await expect(
        paymentContract
          .connect(user)
          .setMaxOrderAmount(ethers.parseEther("2000"))
      ).to.be.reverted;
    });
  });

  describe("ERC20代币支付", function () {
    let orderId;
    let orderAmount;
    let orderData;
    let signature;

    beforeEach(async function () {
      // 创建订单ID（随机bytes32）
      orderId = ethers.keccak256(ethers.toUtf8Bytes(`order-${Date.now()}`));
      orderAmount = ethers.parseEther("1");

      // 获取当前链ID
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // 创建订单数据和签名
      const result = await createOrderAndSignature(
        orderId,
        orderAmount,
        await erc20Token.getAddress(),
        seller.address,
        Math.floor(Date.now() / 1000), // 当前时间戳
        chainId
      );

      orderData = result.orderData;
      signature = result.signature;
    });

    it("应该成功处理ERC20代币支付并正确分润", async function () {
      // 使用ERC20代币支付
      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(
            await erc20Token.getAddress(),
            orderAmount,
            orderData,
            signature
          )
      )
        .to.emit(paymentContract, "PaymentProcessed")
        .withArgs(
          await erc20Token.getAddress(),
          user.address,
          seller.address,
          orderAmount,
          orderId,
          true
        )
        .to.emit(paymentContract, "RevenueShared");

      // 计算分润金额
      const sellerAmount = (orderAmount * BigInt(sellerShareBps)) / 100n;
      const platformAmount = orderAmount - sellerAmount;

      // 检查卖家的代币余额
      expect(await erc20Token.balanceOf(seller.address)).to.equal(sellerAmount);

      // 检查合约（平台）的代币余额
      expect(
        await erc20Token.balanceOf(await paymentContract.getAddress())
      ).to.equal(platformAmount);
    });

    it("不应该处理已处理的订单", async function () {
      // 第一次支付应该成功
      await paymentContract
        .connect(user)
        .payWithERC20(
          await erc20Token.getAddress(),
          orderAmount,
          orderData,
          signature
        );

      // 第二次尝试支付同一订单应该失败
      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(
            await erc20Token.getAddress(),
            orderAmount,
            orderData,
            signature
          )
      ).to.be.revertedWithCustomError(paymentContract, "OrderAlreadyProcessed");
    });

    it("不应该处理金额不匹配的订单", async function () {
      const wrongAmount = ethers.parseEther("2");

      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(
            await erc20Token.getAddress(),
            wrongAmount,
            orderData,
            signature
          )
      ).to.be.revertedWithCustomError(paymentContract, "AmountMismatch");
    });

    it("不应该处理代币不匹配的订单", async function () {
      // 部署另一个ERC20代币
      const AnotherToken = await ethers.getContractFactory("MockERC20");
      const anotherToken = await AnotherToken.deploy("Another Token", "ATK");
      await anotherToken.waitForDeployment();

      // 铸造代币并授权
      await anotherToken.mint(user.address, ethers.parseEther("10"));
      await anotherToken
        .connect(user)
        .approve(await paymentContract.getAddress(), ethers.parseEther("10"));

      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(
            await anotherToken.getAddress(),
            orderAmount,
            orderData,
            signature
          )
      ).to.be.revertedWithCustomError(paymentContract, "TokenMismatch");
    });

    it("不应该处理签名无效的订单", async function () {
      // 使用不同的签名者
      const invalidSignature = await user.signMessage(
        ethers.getBytes(ethers.keccak256(orderData))
      );

      await expect(
        paymentContract
          .connect(user)
          .payWithERC20(
            await erc20Token.getAddress(),
            orderAmount,
            orderData,
            invalidSignature
          )
      ).to.be.revertedWithCustomError(paymentContract, "InvalidSignature");
    });
  });

  describe("原生代币支付", function () {
    let orderId;
    let orderAmount;
    let orderData;
    let signature;

    beforeEach(async function () {
      // 创建订单ID（随机bytes32）
      orderId = ethers.keccak256(ethers.toUtf8Bytes(`order-${Date.now()}`));
      orderAmount = ethers.parseEther("0.1");

      // 获取当前链ID
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // 创建订单数据和签名
      const result = await createOrderAndSignature(
        orderId,
        orderAmount,
        ethers.ZeroAddress, // 原生代币
        seller.address,
        Math.floor(Date.now() / 1000), // 当前时间戳
        chainId
      );

      orderData = result.orderData;
      signature = result.signature;
    });

    it("应该成功处理原生代币支付并正确分润", async function () {
      // 记录初始余额
      const sellerInitialBalance = await ethers.provider.getBalance(
        seller.address
      );
      const contractInitialBalance = await ethers.provider.getBalance(
        await paymentContract.getAddress()
      );

      // 使用原生代币支付
      await expect(
        paymentContract
          .connect(user)
          .payWithNative(orderData, signature, { value: orderAmount })
      )
        .to.emit(paymentContract, "PaymentProcessed")
        .withArgs(
          ethers.ZeroAddress,
          user.address,
          seller.address,
          orderAmount,
          orderId,
          true
        )
        .to.emit(paymentContract, "RevenueShared");

      // 计算分润金额
      const sellerAmount = (orderAmount * BigInt(sellerShareBps)) / 100n;
      const platformAmount = orderAmount - sellerAmount;

      // 检查卖家余额变化
      const sellerFinalBalance = await ethers.provider.getBalance(
        seller.address
      );
      expect(sellerFinalBalance - sellerInitialBalance).to.equal(sellerAmount);

      // 检查合约（平台）余额变化
      const contractFinalBalance = await ethers.provider.getBalance(
        await paymentContract.getAddress()
      );
      expect(contractFinalBalance - contractInitialBalance).to.equal(
        platformAmount
      );
    });

    it("不应该处理金额不匹配的订单", async function () {
      const wrongAmount = ethers.parseEther("0.2");

      await expect(
        paymentContract
          .connect(user)
          .payWithNative(orderData, signature, { value: wrongAmount })
      ).to.be.revertedWithCustomError(paymentContract, "AmountMismatch");
    });
  });

  describe("退款功能", function () {
    let orderId;
    let orderAmount;
    let orderData;
    let signature;

    beforeEach(async function () {
      // 创建订单ID（随机bytes32）
      orderId = ethers.keccak256(ethers.toUtf8Bytes(`order-${Date.now()}`));
      orderAmount = ethers.parseEther("1");

      // 获取当前链ID
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // 创建订单数据和签名
      const result = await createOrderAndSignature(
        orderId,
        orderAmount,
        await erc20Token.getAddress(),
        seller.address,
        Math.floor(Date.now() / 1000), // 当前时间戳
        chainId
      );

      orderData = result.orderData;
      signature = result.signature;

      // 先完成支付
      await paymentContract
        .connect(user)
        .payWithERC20(
          await erc20Token.getAddress(),
          orderAmount,
          orderData,
          signature
        );
    });

    it("所有者应该能够退款已处理的订单", async function () {
      // 创建退款消息
      const refundAmount = ethers.parseEther("0.5");
      const refundReason = "部分退款";
      const timestamp = Math.floor(Date.now() / 1000);
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // 构建退款消息
      const refundMessage = ethers.AbiCoder.defaultAbiCoder().encode(
        [
          "address",
          "address",
          "uint256",
          "bytes32",
          "string",
          "uint256",
          "uint256",
        ],
        [
          await erc20Token.getAddress(),
          user.address,
          refundAmount,
          orderId,
          refundReason,
          chainId,
          timestamp,
        ]
      );

      // 签名退款消息
      const refundSignature = await verifier.signMessage(
        ethers.getBytes(ethers.keccak256(refundMessage))
      );

      // 记录初始余额
      const userInitialBalance = await erc20Token.balanceOf(user.address);

      // 执行退款
      await expect(
        paymentContract
          .connect(owner)
          .refund(
            await erc20Token.getAddress(),
            user.address,
            refundAmount,
            orderId,
            refundReason,
            refundSignature
          )
      )
        .to.emit(paymentContract, "PaymentRefunded")
        .withArgs(
          await erc20Token.getAddress(),
          user.address,
          refundAmount,
          orderId,
          refundReason
        );

      // 检查用户余额变化
      const userFinalBalance = await erc20Token.balanceOf(user.address);
      expect(userFinalBalance - userInitialBalance).to.equal(refundAmount);
    });

    it("不应该允许重复退款", async function () {
      // 创建退款消息
      const refundAmount = ethers.parseEther("0.5");
      const refundReason = "部分退款";
      const timestamp = Math.floor(Date.now() / 1000);
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // 构建退款消息
      const refundMessage = ethers.AbiCoder.defaultAbiCoder().encode(
        [
          "address",
          "address",
          "uint256",
          "bytes32",
          "string",
          "uint256",
          "uint256",
        ],
        [
          await erc20Token.getAddress(),
          user.address,
          refundAmount,
          orderId,
          refundReason,
          chainId,
          timestamp,
        ]
      );

      // 签名退款消息
      const refundSignature = await verifier.signMessage(
        ethers.getBytes(ethers.keccak256(refundMessage))
      );

      // 第一次退款应该成功
      await paymentContract
        .connect(owner)
        .refund(
          await erc20Token.getAddress(),
          user.address,
          refundAmount,
          orderId,
          refundReason,
          refundSignature
        );

      // 第二次尝试退款同一订单应该失败
      await expect(
        paymentContract
          .connect(owner)
          .refund(
            await erc20Token.getAddress(),
            user.address,
            refundAmount,
            orderId,
            refundReason,
            refundSignature
          )
      ).to.be.revertedWithCustomError(paymentContract, "OrderAlreadyRefunded");
    });
  });

  describe("提款功能", function () {
    beforeEach(async function () {
      // 创建订单并支付，让合约有一些ERC20代币
      const orderId = ethers.keccak256(
        ethers.toUtf8Bytes(`order-${Date.now()}`)
      );
      const orderAmount = ethers.parseEther("1");
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const { orderData, signature } = await createOrderAndSignature(
        orderId,
        orderAmount,
        await erc20Token.getAddress(),
        seller.address,
        Math.floor(Date.now() / 1000),
        chainId
      );

      // 执行支付
      await paymentContract
        .connect(user)
        .payWithERC20(
          await erc20Token.getAddress(),
          orderAmount,
          orderData,
          signature
        );

      // 向合约发送一些ETH
      await owner.sendTransaction({
        to: await paymentContract.getAddress(),
        value: ethers.parseEther("1"),
      });
    });

    it("所有者应该能够提取所有代币", async function () {
      const recipient = user.address;

      // 记录初始余额
      const recipientInitialEthBalance = await ethers.provider.getBalance(
        recipient
      );
      const recipientInitialTokenBalance = await erc20Token.balanceOf(
        recipient
      );

      // 提取所有代币
      await expect(
        paymentContract
          .connect(owner)
          .withdrawAllTokens(
            [ethers.ZeroAddress, await erc20Token.getAddress()],
            recipient
          )
      )
        .to.emit(paymentContract, "PlatformRevenueWithdrawn")
        .withArgs(ethers.ZeroAddress, recipient, ethers.parseEther("1"))
        .to.emit(paymentContract, "PlatformRevenueWithdrawn");

      // 检查余额变化
      const recipientFinalEthBalance = await ethers.provider.getBalance(
        recipient
      );
      const recipientFinalTokenBalance = await erc20Token.balanceOf(recipient);

      expect(recipientFinalEthBalance - recipientInitialEthBalance).to.equal(
        ethers.parseEther("1")
      );
      expect(
        recipientFinalTokenBalance - recipientInitialTokenBalance
      ).to.equal(ethers.parseEther("0.2")); // 20%的平台分润

      // 检查合约余额为0
      expect(
        await ethers.provider.getBalance(await paymentContract.getAddress())
      ).to.equal(0);
      expect(
        await erc20Token.balanceOf(await paymentContract.getAddress())
      ).to.equal(0);
    });

    it("非所有者不能提取代币", async function () {
      await expect(
        paymentContract
          .connect(user)
          .withdrawAllTokens(
            [ethers.ZeroAddress, await erc20Token.getAddress()],
            user.address
          )
      ).to.be.reverted;
    });

    it("应该能够查询代币余额", async function () {
      // 检查ETH余额
      expect(
        await paymentContract.getTokenBalance(ethers.ZeroAddress)
      ).to.equal(ethers.parseEther("1"));

      // 检查ERC20代币余额
      expect(
        await paymentContract.getTokenBalance(await erc20Token.getAddress())
      ).to.equal(ethers.parseEther("0.2")); // 20%的平台分润
    });
  });

  describe("紧急功能", function () {
    beforeEach(async function () {
      // 向合约发送一些ETH
      await owner.sendTransaction({
        to: await paymentContract.getAddress(),
        value: ethers.parseEther("1"),
      });

      // 向合约发送一些ERC20代币
      await erc20Token.mint(
        await paymentContract.getAddress(),
        ethers.parseEther("1")
      );
    });

    it("所有者应该能够暂停和恢复合约", async function () {
      // 暂停合约
      await paymentContract.pause();
      expect(await paymentContract.paused()).to.be.true;

      // 恢复合约
      await paymentContract.unpause();
      expect(await paymentContract.paused()).to.be.false;
    });

    it("暂停时应该能够紧急提款", async function () {
      // 暂停合约
      await paymentContract.pause();

      // 记录初始余额
      const recipientInitialEthBalance = await ethers.provider.getBalance(
        user.address
      );

      // 紧急提款ETH
      await expect(paymentContract.emergencyWithdraw(user.address))
        .to.emit(paymentContract, "EmergencyWithdrawal")
        .withArgs(user.address, ethers.parseEther("1"));

      // 检查余额变化
      const recipientFinalEthBalance = await ethers.provider.getBalance(
        user.address
      );
      expect(recipientFinalEthBalance - recipientInitialEthBalance).to.equal(
        ethers.parseEther("1")
      );

      // 紧急提款ERC20
      const recipientInitialTokenBalance = await erc20Token.balanceOf(
        user.address
      );

      await expect(
        paymentContract.emergencyWithdrawERC20(
          await erc20Token.getAddress(),
          user.address
        )
      )
        .to.emit(paymentContract, "PlatformRevenueWithdrawn")
        .withArgs(
          await erc20Token.getAddress(),
          user.address,
          ethers.parseEther("1")
        );

      // 检查余额变化
      const recipientFinalTokenBalance = await erc20Token.balanceOf(
        user.address
      );
      expect(
        recipientFinalTokenBalance - recipientInitialTokenBalance
      ).to.equal(ethers.parseEther("1"));
    });

    it("非暂停时不应该能够紧急提款", async function () {
      await expect(
        paymentContract.emergencyWithdraw(user.address)
      ).to.be.revertedWith("Pausable: not paused");

      await expect(
        paymentContract.emergencyWithdrawERC20(
          await erc20Token.getAddress(),
          user.address
        )
      ).to.be.revertedWith("Pausable: not paused");
    });
  });
});

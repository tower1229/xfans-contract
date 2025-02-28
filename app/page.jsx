"use client";

import { useState, useEffect } from "react";
import PaymentButton from "./components/PaymentButton";

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 模拟从API获取产品列表
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // 在实际应用中，这里应该是一个API调用
        // 这里我们使用模拟数据
        const mockProducts = [
          {
            id: "1",
            title: "高级会员",
            description: "获取所有高级功能的访问权限",
            price: "0.01 ETH",
            image:
              "https://via.placeholder.com/300x200?text=Premium+Membership",
          },
          {
            id: "2",
            title: "专业课程",
            description: "区块链开发专业课程",
            price: "100 USDT",
            image: "https://via.placeholder.com/300x200?text=Pro+Course",
          },
          {
            id: "3",
            title: "数字艺术品",
            description: "限量版数字艺术收藏品",
            price: "50 DAI",
            image: "https://via.placeholder.com/300x200?text=Digital+Art",
          },
        ];

        setProducts(mockProducts);
        setLoading(false);
      } catch (error) {
        console.error("获取产品失败:", error);
        setError("获取产品列表失败，请稍后再试");
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  if (loading) {
    return (
      <div className="container">
        <div className="loading">加载中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="error">{error}</div>
      </div>
    );
  }

  return (
    <main className="container">
      <h1 className="title">XFans 数字商品</h1>
      <p className="description">使用加密货币购买您喜爱的数字商品</p>

      <div className="products-grid">
        {products.map((product) => (
          <div key={product.id} className="product-card">
            <img
              src={product.image}
              alt={product.title}
              className="product-image"
            />
            <div className="product-info">
              <h2 className="product-title">{product.title}</h2>
              <p className="product-description">{product.description}</p>
              <p className="product-price">{product.price}</p>
              <PaymentButton productId={product.id} />
            </div>
          </div>
        ))}
      </div>

      <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem;
        }

        .title {
          font-size: 2.5rem;
          text-align: center;
          margin-bottom: 1rem;
        }

        .description {
          text-align: center;
          color: #666;
          margin-bottom: 3rem;
        }

        .loading,
        .error {
          text-align: center;
          padding: 2rem;
          font-size: 1.2rem;
        }

        .error {
          color: #e74c3c;
        }

        .products-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 2rem;
        }

        .product-card {
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s, box-shadow 0.3s;
        }

        .product-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 10px 20px rgba(0, 0, 0, 0.15);
        }

        .product-image {
          width: 100%;
          height: 200px;
          object-fit: cover;
        }

        .product-info {
          padding: 1.5rem;
        }

        .product-title {
          font-size: 1.5rem;
          margin-bottom: 0.5rem;
        }

        .product-description {
          color: #666;
          margin-bottom: 1rem;
        }

        .product-price {
          font-size: 1.25rem;
          font-weight: bold;
          color: #2ecc71;
          margin-bottom: 1rem;
        }
      `}</style>
    </main>
  );
}

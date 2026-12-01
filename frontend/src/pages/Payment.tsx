
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ShieldCheck,
  CreditCard,
  HardDrive,
  LockKeyhole,
  Loader2,
  CircleCheck,
  CircleX,
} from "lucide-react";
import api from "../services/api";
import "./Payment.css";

type CreatePaymentResponse = {
  data?: {
    paymentUrl?: string;
  };
  paymentUrl?: string;
  message?: string;
};

function Payment() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const price = 29000;

  const responseCode = searchParams.get("vnp_ResponseCode");
  const transactionStatus = searchParams.get("vnp_TransactionStatus");
  const transactionRef = searchParams.get("vnp_TxnRef");
  const amount = searchParams.get("vnp_Amount");

  const hasVnPayResult = responseCode !== null;

  const paymentSuccess =
    responseCode === "00" && transactionStatus === "00";

  const formatPrice = (value: number) =>
    new Intl.NumberFormat("vi-VN").format(value) + "đ";

  const handlePayment = async () => {
    const token = localStorage.getItem("accessToken");

    if (!token) {
      setErrorMessage(
        "Bạn cần đăng nhập trước khi thực hiện thanh toán."
      );
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const response = await api.post<CreatePaymentResponse>(
        "/payments/create"
      );

      const result = response.data?.data ?? response.data;
      const paymentUrl = result?.paymentUrl;

      if (!paymentUrl) {
        throw new Error("Backend không trả về đường dẫn thanh toán VNPay.");
      }

      window.location.assign(paymentUrl);
    } catch (error: any) {
      console.error("Create VNPay payment error:", error);

      setErrorMessage(
        error?.response?.data?.message ||
        error?.message ||
        "Không thể tạo giao dịch. Vui lòng thử lại."
      );

      setLoading(false);
    }
  };

  // Hiển thị kết quả khi VNPay chuyển hướng về
  if (hasVnPayResult) {
    return (
      <div className="payment-page">
        <header className="payment-header">
          <div className="payment-logo" onClick={() => navigate("/")}>
            <HardDrive size={27} />
            <span>Spring Mini Drive</span>
          </div>
        </header>

        <main className="payment-container">
          <div className="payment-card" style={{
            maxWidth: 650,
            margin: "50px auto",
            textAlign: "center",
            padding: 40
          }}>
            {paymentSuccess ? (
              <>
                <CircleCheck
                  size={64}
                  color="#16a34a"
                  style={{ marginBottom: 20 }}
                />
                <h1>VNPay thông báo thanh toán thành công!</h1>
                <p>
                  Giao dịch đã được VNPay thông báo thành công.
                  Hệ thống đang xác minh giao dịch và cập nhật gói Premium.
                </p>
              </>
            ) : (
              <>
                <CircleX
                  size={64}
                  color="#dc2626"
                  style={{ marginBottom: 20 }}
                />
                <h1>Thanh toán chưa thành công</h1>
                <p>
                  Giao dịch không thành công hoặc chưa được VNPay xác nhận.
                  Bạn có thể thử thanh toán lại.
                </p>
              </>
            )}

            <div style={{
              margin: "25px 0",
              padding: 20,
              background: "#f3f4f6",
              borderRadius: 12,
              textAlign: "left"
            }}>
              <p>
                <strong>Mã giao dịch:</strong>{" "}
                {transactionRef || "Không có"}
              </p>
              <p>
                <strong>Số tiền:</strong>{" "}
                {amount
                  ? formatPrice(Number(amount) / 100)
                  : formatPrice(price)}
              </p>
              <p>
                <strong>Mã phản hồi VNPay:</strong>{" "}
                {responseCode}
              </p>
              <p>
                <strong>Trạng thái giao dịch:</strong>{" "}
                {transactionStatus || "Không có"}
              </p>
            </div>

            {paymentSuccess && (
              <p style={{ color: "#64748b", fontSize: 14 }}>
                Lưu ý: Gói Premium chỉ được kích hoạt sau khi Backend
                xác minh thông báo IPN từ VNPay.
              </p>
            )}

            <button
              className="payment-submit"
              style={{ marginTop: 20 }}
              onClick={() => navigate("/")}
            >
              Về trang chủ
            </button>

            {!paymentSuccess && (
              <button
                className="payment-back"
                style={{ margin: "15px auto 0" }}
                onClick={() => navigate("/payment")}
              >
                Thử thanh toán lại
              </button>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="payment-page">
      <header className="payment-header">
        <div className="payment-logo" onClick={() => navigate("/")}>
          <HardDrive size={27} />
          <span>Spring Mini Drive</span>
        </div>

        <div className="payment-security">
          <LockKeyhole size={16} />
          <span>Thanh toán an toàn</span>
        </div>
      </header>

      <main className="payment-container">
        <button
          className="payment-back"
          onClick={() => navigate("/premium")}
        >
          <ArrowLeft size={18} />
          Quay lại gói Premium
        </button>

        <div className="payment-heading">
          <h1>Hoàn tất đăng ký Premium</h1>
          <p>
            Chỉ còn một bước nữa để mở rộng không gian lưu trữ của bạn.
          </p>
        </div>

        <div className="payment-content">
          <section className="payment-left">
            <div className="payment-card">
              <h2>Thông tin gói dịch vụ</h2>

              <div className="payment-plan">
                <div className="payment-plan-icon">
                  <HardDrive size={28} />
                </div>

                <div className="payment-plan-info">
                  <h3>Spring Mini Drive Premium</h3>
                  <p>Dung lượng lưu trữ 10 GB</p>
                </div>

                <span className="premium-label">PREMIUM</span>
              </div>

              <div className="payment-benefits">
                <div><Check size={17} /><span>10 GB dung lượng lưu trữ</span></div>
                <div><Check size={17} /><span>Quản lý và lưu trữ tệp tin</span></div>
                <div><Check size={17} /><span>Chia sẻ tệp tin thuận tiện</span></div>
                <div><Check size={17} /><span>Trải nghiệm không gian lưu trữ mở rộng</span></div>
              </div>
            </div>

            <div className="payment-card">
              <h2>Phương thức thanh toán</h2>

              <div className="payment-method selected">
                <div className="method-icon vnpay-icon">
                  <CreditCard size={24} />
                </div>

                <div className="method-info">
                  <strong>VNPay</strong>
                  <span>Thanh toán qua cổng VNPay</span>
                </div>

                <span className="method-radio">
                  <Check size={14} />
                </span>
              </div>
            </div>
          </section>

          <aside className="payment-right">
            <div className="payment-card order-card">
              <h2>Tóm tắt đơn hàng</h2>

              <div className="order-row">
                <span>Gói Premium</span>
                <strong>{formatPrice(price)}</strong>
              </div>

              <div className="order-row">
                <span>Thời hạn</span>
                <strong>1 tháng</strong>
              </div>

              <div className="order-divider" />

              <div className="order-total">
                <span>Tổng thanh toán</span>
                <strong>{formatPrice(price)}</strong>
              </div>

              {errorMessage && (
                <p style={{
                  color: "#dc2626",
                  margin: "15px 0",
                  fontSize: 14
                }}>
                  {errorMessage}
                </p>
              )}

              <button
                className="payment-submit"
                onClick={handlePayment}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2
                      size={18}
                      style={{ verticalAlign: "middle", marginRight: 8 }}
                    />
                    Đang tạo giao dịch...
                  </>
                ) : (
                  "Xác nhận thanh toán"
                )}
              </button>

              <div className="payment-note">
                <ShieldCheck size={18} />
                <span>
                  Giao dịch được xử lý qua cổng thanh toán VNPay.
                  Gói Premium được kích hoạt sau khi Backend xác minh giao dịch.
                </span>
              </div>
            </div>

            <p className="payment-support">
              Cần hỗ trợ? Liên hệ đội ngũ Spring Mini Drive.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default Payment;

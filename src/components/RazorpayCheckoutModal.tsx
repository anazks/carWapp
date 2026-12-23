import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export default function RazorpayCheckoutModal({
  visible,
  razorpayKey,
  orderId,
  amountPaise,
  shopName,
  description,
  prefill,
  onSuccess,
  onFailure,
  onClose,
}: {
  visible: boolean;
  razorpayKey: string;
  orderId: string;
  amountPaise: number;
  shopName: string;
  description: string;
  prefill: { name?: string; email?: string; contact?: string };
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onClose: () => void;
}) {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      </head>
      <body style="margin:0;padding:0;background:#f8fafc;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">
        <p style="color:#475569;font-size:14px;">Opening Razorpay Checkout…</p>
        <script>
          var options = {
            key: ${JSON.stringify(razorpayKey)},
            amount: ${Number(amountPaise)},
            currency: "INR",
            name: ${JSON.stringify(shopName)},
            description: ${JSON.stringify(description)},
            order_id: ${JSON.stringify(orderId)},
            prefill: {
              name: ${JSON.stringify(prefill.name || "Customer")},
              email: ${JSON.stringify(prefill.email || "customer@example.com")},
              contact: ${JSON.stringify(prefill.contact || "9999999999")}
            },
            theme: { color: "#0d9488" },
            handler: function (response) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: "SUCCESS",
                payload: response
              }));
            },
            modal: {
              ondismiss: function () {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: "DISMISSED"
                }));
              }
            }
          };
          var rzp = new Razorpay(options);
          rzp.on("payment.failed", function (resp) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: "FAILED",
              message: (resp && resp.error && resp.error.description) || "Payment failed"
            }));
          });
          rzp.open();
        </script>
      </body>
    </html>
  `;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Razorpay Secure Payment</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>
        <WebView
          originWhitelist={["*"]}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          onMessage={(event) => {
            try {
              const msg = JSON.parse(event.nativeEvent.data);
              if (msg.type === "SUCCESS") {
                onSuccess(msg.payload);
              } else if (msg.type === "FAILED") {
                onFailure(msg.message || "Payment failed");
              } else if (msg.type === "DISMISSED") {
                onClose();
              }
            } catch {
              onFailure("Unexpected payment response.");
            }
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#ffffff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerTitle: { fontSize: 15, fontWeight: "800", color: "#0f172a" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
});

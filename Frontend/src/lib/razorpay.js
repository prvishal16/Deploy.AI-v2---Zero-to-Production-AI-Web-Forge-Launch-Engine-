let loadingPromise = null;

export function loadRazorpay() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout can only load in a browser."));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!loadingPromise) {
    loadingPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else {
          loadingPromise = null;
          reject(new Error("Razorpay Checkout did not initialise. Please try again."));
        }
      };
      script.onerror = () => {
        loadingPromise = null;
        script.remove();
        reject(new Error("Could not load Razorpay Checkout. Check your connection and try again."));
      };
      document.body.appendChild(script);
    });
  }
  return loadingPromise;
}

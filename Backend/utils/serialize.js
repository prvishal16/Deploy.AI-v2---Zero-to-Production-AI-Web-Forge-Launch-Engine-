export function publicUser(user) {
  if (!user) return null;
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    credit: user.credit ?? 0,
    plan: user.plan || "free",
    isTestAccount: Boolean(user.isTestAccount),
    createdAt: user.createdAt,
  };
}

export function messageToClient(message) {
  return {
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
  };
}

export function publicOrder(order) {
  return {
    id: String(order._id),
    plan: order.plan,
    amount: order.amount,
    currency: order.currency,
    credits: order.credits,
    status: order.status,
    credited: Boolean(order.credited),
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId || null,
  };
}

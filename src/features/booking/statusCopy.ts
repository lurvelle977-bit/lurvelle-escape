// Plain-language status text shown to customers (internal statuses are never shown as raw codes)
export const customerStatus: Record<string, { label: string; message: string }> = {
  PENDING: { label: "Awaiting review", message: "We have your request and will review it shortly." },
  UNDER_REVIEW: { label: "Under review", message: "Our team is checking availability for your trip." },
  ALTERNATIVE_PROPOSED: { label: "Alternative suggested", message: "We have suggested an alternative. Please review it below and accept or decline." },
  QUOTED: { label: "Quotation ready", message: "Your quotation is ready. Please review it below." },
  QUOTE_ACCEPTED: { label: "Quotation accepted", message: "Thank you. We will send you the payment instructions shortly." },
  QUOTE_REJECTED: { label: "Quotation declined", message: "The quotation was declined." },
  PAYMENT_PENDING: { label: "Payment pending", message: "Please complete your payment using the instructions below." },
  PAYMENT_RECEIVED: { label: "Payment received", message: "We received your payment and are finalising your booking." },
  CONFIRMED: { label: "Confirmed", message: "Your booking is confirmed." },
  SCHEDULED: { label: "Confirmed and scheduled", message: "Your trip is confirmed and scheduled." },
  CANCELLED: { label: "Cancelled", message: "This request was cancelled." },
  COMPLETED: { label: "Completed", message: "This trip is complete. Thank you for travelling with us." },
};

// What happens next, from the customer's side (shown under the progress indicator)
export const customerNextStep: Record<string, string> = {
  PENDING: "We will start reviewing your request shortly.",
  UNDER_REVIEW: "We are checking availability and will send you a quotation.",
  ALTERNATIVE_PROPOSED: "Your answer: accept or decline the suggestion below.",
  QUOTED: "Your answer: accept or decline the quotation below.",
  QUOTE_ACCEPTED: "We will send you the payment instructions.",
  QUOTE_REJECTED: "No further action is needed.",
  PAYMENT_PENDING: "Your action: complete the payment using the instructions below.",
  PAYMENT_RECEIVED: "We will confirm your booking now that the payment is verified.",
  CONFIRMED: "Nothing to do. We will see you on the day of travel.",
  SCHEDULED: "Nothing to do. We will see you on the day of travel.",
  CANCELLED: "No further action is needed.",
  COMPLETED: "We hope you enjoyed your trip.",
};

// What happens next, from the admin's side (the same statuses, the action the team owns)
export const adminNextStep: Record<string, string> = {
  PENDING: "Start the review to check availability.",
  UNDER_REVIEW: "Prepare a quotation, or suggest an alternative if the request cannot be met as asked.",
  ALTERNATIVE_PROPOSED: "Waiting for the customer to accept or decline the alternative.",
  QUOTED: "Waiting for the customer to accept or decline the quotation.",
  QUOTE_ACCEPTED: "Send the payment instructions.",
  QUOTE_REJECTED: "The customer declined. Reopen the review or cancel.",
  PAYMENT_PENDING: "Verify the payment when it arrives.",
  PAYMENT_RECEIVED: "Confirm the booking (needs a vehicle and a driver).",
  CONFIRMED: "Confirmed. Assign resources if still missing, then run the trip.",
  SCHEDULED: "Trip scheduled. Mark it completed after it has run.",
  CANCELLED: "Closed. No further action.",
  COMPLETED: "Closed. No further action.",
};

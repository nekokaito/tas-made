interface GuideTopic {
  section: string;
  title: string;
  summary: string;
  steps: readonly { action: string; description: string }[];
  example: string;
}

export const guideTopics: readonly GuideTopic[] = [
  {
    section: "orders",
    title: "Handle an order",
    summary: "From a new checkout to delivery.",
    steps: [
      {
        action: "Open Orders and select View.",
        description:
          "Customers place orders through checkout. Find the order by number and check the items, phone number, and delivery address.",
      },
      {
        action: "Check the payment before preparing the parcel.",
        description:
          "If payment still needs checking, review it in Payments using the next guide.",
      },
      {
        action: "After delivery, select Update status.",
        description:
          "Choose Mark delivered, confirm, and select Save changes. If the order cannot go ahead, choose Cancel order and enter a reason. Handle any verified payment on a cancelled order separately.",
      },
      {
        action: "Select Download receipt when you need a copy.",
        description: "Use the download icon on the order to save its receipt.",
      },
    ],
    example: "Payment verified → Parcel delivered → Mark delivered",
  },
  {
    section: "payments",
    title: "Check an order payment",
    summary: "Match a transfer and record your decision.",
    steps: [
      {
        action: "Find the pending payment and select View.",
        description:
          "Check the order total and the transfer details the customer submitted.",
      },
      {
        action: "Open your bKash or Nagad transaction history.",
        description:
          "Match the receiving number, sender number, transaction ID, reference, and full amount against the actual transfer.",
      },
      {
        action: "Select Edit and record your decision.",
        description:
          "Choose Verify payment if everything matches. Choose Reject payment and enter a reason if there is a mismatch. Tick the confirmations and select Save changes.",
      },
    ],
    example:
      "The order is ৳850 and the transfer is only ৳800 → Reject payment and explain the difference.",
  },
  {
    section: "users",
    title: "Manage customers",
    summary: "Find a customer and manage account access.",
    steps: [
      {
        action: "Search Customers by name, email, or phone.",
        description:
          "Select View to check their details before making changes.",
      },
      {
        action: "Choose Block only when access needs to be restricted.",
        description:
          "Enter a reason, tick the confirmation, and select Save changes.",
      },
      {
        action: "Choose Unblock to restore customer access.",
        description:
          "Confirm the change and save when the issue has been resolved.",
      },
    ],
    example:
      "An issue with a blocked account has been resolved → Unblock the customer.",
  },
  {
    section: "custom-orders",
    title: "Reply to a custom request",
    summary: "Send a price quote or explain why you have to decline.",
    steps: [
      {
        action: "Find a pending request and select View.",
        description:
          "Read what the customer wants and check any photo or product they included.",
      },
      {
        action: "Select Review.",
        description:
          "Choose Issue quote, or Approve and send quote for a product request. Enter the price in BDT and add a note if helpful. If you cannot take the request, choose Reject request and explain why.",
      },
      {
        action: "Confirm, save, and wait for the customer.",
        description:
          "The customer must accept the quote and place the order through checkout.",
      },
    ],
    example:
      "A customer asks for a blue crochet bag → Send a ৳1,200 quote and note the shade of blue.",
  },
  {
    section: "products",
    title: "Add or update a product",
    summary: "Create a listing, adjust stock, or hide an item.",
    steps: [
      {
        action: "Open Products and select Add product.",
        description:
          "Enter the name, description, price in BDT, and quantity in stock. Add one photo and choose a category. Create it in Categories first if needed.",
      },
      {
        action: "Select Save changes.",
        description:
          "Use Edit later to update the photo, price, stock, or other details.",
      },
      {
        action: "Use the Active switch to hide a product.",
        description:
          "The switch shows Disabled when the listing is hidden. Set stock to zero when an item sells out and should stay visible.",
      },
    ],
    example:
      "Two of five crochet flowers sold → Edit the product and set stock to 3.",
  },
  {
    section: "notifications",
    title: "Work through notifications",
    summary: "See what needs attention and jump to the right record.",
    steps: [
      {
        action: "Select the bell or open Notifications.",
        description:
          "Look for unread alerts about new orders, payments, and custom requests.",
      },
      {
        action: "Select Open on an alert.",
        description:
          "Follow it to the related record and take care of the order, payment, or request there.",
      },
      {
        action: "Clear alerts you have already read.",
        description:
          "Use Mark as read when it appears, or Mark all as read once you have checked your inbox.",
      },
    ],
    example:
      "A new payment alert appears → Open it and check the transfer in Payments.",
  },
];

export const otherCmsTools = [
  {
    section: "dashboard",
    description: "See what needs attention across the store.",
  },
  {
    section: "analytics",
    description:
      "See live visitors and select dates for page views and sessions.",
  },
  {
    section: "payment-methods",
    description:
      "Add or edit the bKash or Nagad accounts that receive customer payments.",
  },
  {
    section: "categories",
    description: "Group similar products so shoppers can find them.",
  },
  {
    section: "reels",
    description: "Select Add reel and paste a public Instagram Reel link.",
  },
  { section: "profile", description: "Update your own admin profile details." },
] as const;

export const guideQuestions = [
  "Mark delivered?",
  "Verify a payment?",
  "Unblock a customer?",
  "Send a quote?",
  "Hide a product?",
  "Find unread alerts?",
] as const;

export const guideSearchPhrases: Record<string, readonly string[]> = {
  orders: [
    "delivery address",
    "mark delivered",
    "update order status",
    "cancel order",
    "download receipt",
    "find order number",
    "prepare parcel",
  ],
  payments: [
    "verify payment",
    "approve payment",
    "reject payment",
    "check transfer",
    "wrong amount",
    "payment mismatch",
    "transaction id",
  ],
  users: [
    "block customer",
    "unblock customer",
    "restore account access",
    "find customer",
    "customer phone",
  ],
  "custom-orders": [
    "custom request",
    "send quote",
    "issue quote",
    "accept quote",
    "reject request",
    "remake request",
  ],
  products: [
    "add product",
    "hide product",
    "disable listing",
    "update price",
    "change stock",
    "out of stock",
    "sold out",
    "replace product photo",
  ],
  notifications: [
    "unread alert",
    "mark as read",
    "mark all as read",
    "notification bell",
    "open alert",
  ],
  dashboard: ["store overview", "what needs attention", "dashboard totals"],
  analytics: ["live visitor", "page view", "store traffic", "unique session"],
  "payment-methods": [
    "receiving account",
    "add bkash number",
    "change bkash number",
    "add nagad number",
    "change nagad number",
  ],
  categories: ["add category", "product category", "group products"],
  reels: ["add reel", "instagram video", "publish reel"],
  profile: ["admin profile", "my profile", "change my name", "profile picture"],
};

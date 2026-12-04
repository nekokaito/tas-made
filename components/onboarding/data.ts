export const guideSteps = [
  {
    title: "Find something you'll love.",
    description:
      "Explore our collection of handmade crochet creations, discover new arrivals, and find your next favorite.",
    art: "collection",
  },
  {
    title: "Your imagination, our stitches.",
    description:
      "Have something special in mind? Request a personalized crochet creation made just for you.",
    hint: "Find it under Custom orders in the navigation.",
    art: "thread",
  },
  {
    title: "Save a little happiness.",
    description:
      "Found something you love? Save it to your wishlist and come back whenever you're ready.",
    art: "heart",
  },
  {
    title: "From our hands to yours.",
    description:
      "Add your favorite creations to your cart, provide your delivery information, and complete your order in a few simple steps.",
    art: "bag",
  },
  {
    title: "Follow every little stitch.",
    description:
      "Visit your profile to manage your information, view your orders, and track their progress.",
    art: "orders",
  },
  {
    title: "Let the handmade magic begin.",
    description:
      "You're all set to explore TasMade and discover something made with love.",
    art: "celebration",
  },
] as const;

const nav = (href: string) => `[data-sound-nav] a[href="${href}"]`;

export const tourSteps = [
  {
    title: "Product collection",
    description: "Open Products to browse the handmade collection.",
    route: "/profile",
    target: nav("/products"),
  },
  {
    title: "Custom orders",
    description:
      "Open Custom orders to request a design or see the quotes you've received.",
    route: "/profile",
    target: nav("/custom-order"),
  },
  {
    title: "Wishlist",
    description: "Open the heart icon to find your saved creations.",
    route: "/profile",
    target: nav("/wishlist"),
  },
  {
    title: "Shopping bag",
    description: "Open your bag to review your items and start checkout.",
    route: "/profile",
    target: "[data-bag-target]",
  },
  {
    title: "Checkout",
    description:
      "When your bag has items, this is where you enter delivery details and review payment.",
    route: "/checkout",
    target: "[data-onboarding-checkout]",
  },
  {
    title: "Your profile",
    description:
      "Use your profile icon to manage your account and find My orders.",
    route: "/profile",
    target: nav("/profile"),
  },
  {
    title: "Order tracking",
    description:
      "Open My orders from your profile to see the current status of each purchase here.",
    route: "/orders",
    target: "#order-tracking",
  },
] as const;

export type GuideArt = "welcome" | (typeof guideSteps)[number]["art"];
export type TourStep = (typeof tourSteps)[number];

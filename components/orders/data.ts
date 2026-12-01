export const statuses: Record<string, { title: string; description: string }> =
  {
    pending: {
      title: "Pending",
      description: "Your order is awaiting completion.",
    },
    completed: {
      title: "Completed",
      description: "Your order has been marked completed by the store.",
    },
    not_completed: {
      title: "Not completed",
      description: "The store could not complete your order.",
    },
  };

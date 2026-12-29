// Made-up demo tasks: one source for the finished state in the HTML and for scripts/demo.js.
export const TASKS = [
  {
    "name": "Orders",
    "title": "A customer asks to move a delivery to Friday.",
    "inLabel": "Customer’s email",
    "message": [
      "Hello. Could you deliver on Friday instead of Wednesday?",
      "Thank you, Example Co."
    ],
    "steps": [
      [
        "Inbox",
        "reads the customer’s email.",
        "Delivery wanted on Friday.",
        ""
      ],
      [
        "Orders",
        "finds the order.",
        "Delivery set for Wednesday.",
        ""
      ],
      [
        "Planner",
        "checks the calendar.",
        "Warehouse closed on Friday. Proposes Monday.",
        "Plan changed"
      ],
      [
        "Writer",
        "writes the reply.",
        "Reply ready for you.",
        ""
      ],
      [
        "Checker",
        "checks the reply.",
        "",
        ""
      ]
    ],
    "outLabel": "Reply",
    "draft": [
      "Hello. Our warehouse is closed on Friday, so we will deliver on Monday. If that does not suit you, please reply.",
      "Kind regards, the orders team"
    ],
    "finding": "Checker: the reply matches the calendar. The customer asked for Friday.",
    "question": "Send this reply and move the delivery to Monday?",
    "approve": "Approve reply and delivery",
    "sent": "Approved. A real crew would send the reply and move the delivery.",
    "fine": "Demonstration: nothing was sent.",
    "undone": "Undone. Nothing was sent. The delivery stays on Wednesday.",
    "held": "Not sent. The reply waits for your yes.",
    "stopped": "Stopped. Nothing was sent and nothing was changed.",
    "say": {
      "ask": "The crew is waiting. It needs your yes to send the reply and move the delivery.",
      "sent": "Approved. In this demonstration nothing was sent.",
      "undone": "Undone. The reply waits for your yes again.",
      "held": "Not sent. The reply waits for your yes.",
      "stopped": "Stopped. Nothing was sent."
    }
  },
  {
    "name": "Finance",
    "title": "A supplier’s invoice doesn’t match the order.",
    "inLabel": "Supplier’s email",
    "message": [
      "Hello. Attached is our invoice for 120 chairs.",
      "Thank you, Example Supplies"
    ],
    "steps": [
      [
        "Inbox",
        "reads the supplier’s email.",
        "Invoice for 120 chairs.",
        ""
      ],
      [
        "Orders",
        "finds the order.",
        "Order for 100 chairs.",
        ""
      ],
      [
        "Warehouse",
        "checks the delivery note.",
        "100 chairs arrived. Proposes asking for a new invoice.",
        "Numbers differ"
      ],
      [
        "Writer",
        "writes the reply.",
        "Reply ready for you.",
        ""
      ],
      [
        "Checker",
        "checks the reply.",
        "",
        ""
      ]
    ],
    "outLabel": "Reply",
    "draft": [
      "Hello. We ordered and received 100 chairs, but your invoice is for 120. Please send a new invoice.",
      "Kind regards, the finance team"
    ],
    "finding": "Checker: the reply matches the order and delivery note. The invoice says 120.",
    "question": "Send this reply and hold the payment?",
    "approve": "Approve reply and hold payment",
    "sent": "Approved. A real crew would send the reply and hold the payment.",
    "fine": "Demonstration: nothing was sent.",
    "undone": "Undone. Nothing was sent. The payment is unchanged.",
    "held": "Not sent. The reply waits for your yes.",
    "stopped": "Stopped. Nothing was sent and nothing was changed.",
    "say": {
      "ask": "The crew is waiting. It needs your yes to send the reply and hold the payment.",
      "sent": "Approved. In this demonstration nothing was sent.",
      "undone": "Undone. The reply waits for your yes again.",
      "held": "Not sent. The reply waits for your yes.",
      "stopped": "Stopped. Nothing was sent."
    }
  },
  {
    "name": "Software",
    "title": "A customer can’t save a delivery date.",
    "inLabel": "Customer’s report",
    "message": [
      "Hello. I can’t save a delivery date in December. The page shows an error.",
      "Thank you, Example Co."
    ],
    "steps": [
      [
        "Inbox",
        "reads the customer’s report.",
        "Saving a date fails.",
        ""
      ],
      [
        "Coder",
        "finds the cause.",
        "The order form rejects December dates.",
        ""
      ],
      [
        "Tester",
        "tries the other forms.",
        "The delivery form has the same fault. Proposes fixing both.",
        "Plan changed"
      ],
      [
        "Writer",
        "writes the fix.",
        "Fix ready for you.",
        ""
      ],
      [
        "Checker",
        "checks the fix.",
        "",
        ""
      ]
    ],
    "outLabel": "Fix",
    "draft": [
      "Let the order form and the delivery form accept December dates.",
      ""
    ],
    "finding": "Checker: December dates save on both forms in a test. Your code is unchanged.",
    "question": "Add this fix to your code?",
    "approve": "Approve fix",
    "sent": "Approved. With a real crew, someone at your company would now add the fix.",
    "fine": "Demonstration: no code was changed.",
    "undone": "Undone. The fix was not added.",
    "held": "Not added. The fix waits for your yes.",
    "stopped": "Stopped. Nothing was sent and nothing was changed.",
    "say": {
      "ask": "The crew is waiting. It needs your yes for the fix.",
      "sent": "Approved. In this demonstration no code was changed.",
      "undone": "Undone. The fix waits for your yes again.",
      "held": "Not added. The fix waits for your yes.",
      "stopped": "Stopped. Nothing was changed."
    }
  }
];

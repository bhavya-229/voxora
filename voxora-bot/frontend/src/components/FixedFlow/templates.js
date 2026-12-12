export const getTemplateForUseCase = (useCase) => {
  const getId = () => `step_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  const templates = {
    "Banking": [
      {
        name: "Main Menu",
        flows: [
          {
            name: "Welcome Intent",
            steps: [
              { id: getId(), type: "text", data: { text: "Welcome to Secure Bank. How may I assist you with your banking needs today?", buttons: [] } },
              { id: getId(), type: "condition", data: { conditionText: "User Intent", branches: [{ id: "b1", label: "Check Balance", target: "" }, { id: "b2", label: "Transfer Funds", target: "" }, { id: "b3", label: "Report Fraud", target: "" }] } }
            ]
          },
          {
            name: "Check Balance",
            steps: [
              { id: getId(), type: "text", data: { text: "To proceed, please provide the last four digits of your account number.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "acc_last_4" } },
              { id: getId(), type: "api_call", data: { url: "https://api.securebank.com/v1/balance", method: "GET" } },
              { id: getId(), type: "text", data: { text: "Your current account balance is $4,250.00. Is there anything else I can assist you with?", buttons: [] } }
            ]
          },
          {
            name: "Transfer Funds",
            steps: [
              { id: getId(), type: "text", data: { text: "Please specify the recipient for this transfer.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "transfer_recipient" } },
              { id: getId(), type: "text", data: { text: "What is the desired transfer amount?", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "transfer_amount" } }
            ]
          }
        ]
      },
      {
        name: "Support & Security",
        flows: [
          {
            name: "Report Fraud",
            steps: [
              { id: getId(), type: "text", data: { text: "I understand you wish to report fraudulent activity. I am transferring you to a live security specialist immediately.", buttons: [] } },
              { id: getId(), type: "transfer_agent", data: { message: "Fraud Report Escalation" } }
            ]
          }
        ]
      }
    ],
    "Insurance": [
      {
        name: "Policy Management",
        flows: [
          {
            name: "Welcome Intent",
            steps: [
              { id: getId(), type: "text", data: { text: "Welcome to Prime Insurance. Are you calling to file a new claim or to review an existing policy?", buttons: [] } },
              { id: getId(), type: "condition", data: { conditionText: "Intent", branches: [{ id: "b1", label: "File Claim", target: "" }, { id: "b2", label: "Check Policy", target: "" }] } }
            ]
          },
          {
            name: "Check Policy",
            steps: [
              { id: getId(), type: "text", data: { text: "Please provide your 9-digit policy number for verification.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "policy_number" } },
              { id: getId(), type: "text", data: { text: "Thank you. Your policy is active and currently in good standing.", buttons: [] } }
            ]
          }
        ]
      },
      {
        name: "Claims Department",
        flows: [
          {
            name: "File a Claim",
            steps: [
              { id: getId(), type: "text", data: { text: "I can assist you with filing a claim. Please specify the type of claim (e.g., Auto, Home, Health).", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "claim_type" } },
              { id: getId(), type: "text", data: { text: "Please provide a brief description of the incident.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "claim_description" } },
              { id: getId(), type: "text", data: { text: "Thank you for the details. A claims adjuster will review your case and contact you within 24 hours.", buttons: [] } }
            ]
          }
        ]
      }
    ],
    "Healthcare": [
      {
        name: "Patient Services",
        flows: [
          {
            name: "Welcome Intent",
            steps: [
              { id: getId(), type: "text", data: { text: "Welcome to Care Clinic. Would you like to schedule an appointment or review laboratory results?", buttons: [] } },
              { id: getId(), type: "condition", data: { conditionText: "Intent", branches: [{ id: "b1", label: "Book Appointment", target: "" }, { id: "b2", label: "Check Results", target: "" }] } }
            ]
          },
          {
            name: "Book Appointment",
            steps: [
              { id: getId(), type: "text", data: { text: "Are you a new or existing patient with our clinic?", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "patient_status" } },
              { id: getId(), type: "text", data: { text: "Which department would you like to schedule this appointment with?", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "department" } }
            ]
          }
        ]
      },
      {
        name: "Records",
        flows: [
          {
            name: "Check Results",
            steps: [
              { id: getId(), type: "text", data: { text: "To ensure your privacy, please provide your Patient ID and Date of Birth.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "patient_auth" } },
              { id: getId(), type: "text", data: { text: "Your recent laboratory results are normal. There are no additional notes from your physician.", buttons: [] } }
            ]
          }
        ]
      }
    ],
    "E-Commerce": [
      {
        name: "Shopping & Support",
        flows: [
          {
            name: "Welcome Intent",
            steps: [
              { id: getId(), type: "text", data: { text: "Welcome to our store. How may I assist you today? You can inquire about an order, request a refund, or browse products.", buttons: [] } },
              { id: getId(), type: "condition", data: { conditionText: "Intent", branches: [{ id: "b1", label: "Track Order", target: "" }, { id: "b2", label: "Refund", target: "" }, { id: "b3", label: "Product Query", target: "" }] } }
            ]
          },
          {
            name: "Product Query",
            steps: [
              { id: getId(), type: "text", data: { text: "Please specify the product or category you are looking for.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "product_query" } },
              { id: getId(), type: "llm_prompt", data: { prompt: "You are a professional e-commerce assistant. The user is asking about {{product_query}}. Recommend 2 related items from our catalog in a formal tone." } }
            ]
          }
        ]
      },
      {
        name: "Orders & Returns",
        flows: [
          {
            name: "Track Order",
            steps: [
              { id: getId(), type: "text", data: { text: "Please provide your Order Identification Number.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "order_id" } },
              { id: getId(), type: "api_call", data: { url: "https://api.store.com/v1/orders/{{order_id}}", method: "GET" } },
              { id: getId(), type: "text", data: { text: "Your order is currently out for delivery and is expected to arrive by 8:00 PM today.", buttons: [] } }
            ]
          },
          {
            name: "Refund Request",
            steps: [
              { id: getId(), type: "text", data: { text: "I can assist you with processing a refund. Please specify the reason for the return.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "return_reason" } },
              { id: getId(), type: "text", data: { text: "A return shipping label has been dispatched to your email address. The refund will be issued upon receipt of the returned item.", buttons: [] } }
            ]
          }
        ]
      }
    ],
    "Customer Support": [
      {
        name: "General Support",
        flows: [
          {
            name: "Welcome Intent",
            steps: [
              { id: getId(), type: "text", data: { text: "Welcome to Customer Support. Please describe the issue you are experiencing, and I will assist you promptly.", buttons: [] } },
              { id: getId(), type: "user_input", data: { variable: "user_issue" } },
              { id: getId(), type: "llm_prompt", data: { prompt: "You are a professional customer support representative. Resolve the user issue based on the provided query: {{user_issue}}. Maintain a polite, formal tone. If it cannot be resolved, output ESCALATE." } },
              { id: getId(), type: "condition", data: { conditionText: "Check Escalation", branches: [{ id: "b1", label: "ESCALATE", target: "" }] } }
            ]
          }
        ]
      },
      {
        name: "Escalation Paths",
        flows: [
          {
            name: "Human Handoff",
            steps: [
              { id: getId(), type: "text", data: { text: "I am transferring you to a live support representative who can assist you further. Please hold.", buttons: [] } },
              { id: getId(), type: "transfer_agent", data: { message: "Support Escalation" } }
            ]
          }
        ]
      }
    ]
  };

  return templates[useCase] || null;
};

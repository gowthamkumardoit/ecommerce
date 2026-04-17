import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { bodyToHtml, loadTemplate, renderTemplate, sendMail } from "./sendMail";

export const onNewsletterSubscribed = onDocumentCreated(
  { document: "newsletter_subscribers/{id}", region: "asia-south1" },
  async (event) => {
    const data = event.data?.data();
    if (!data?.email) return;
    const tpl = await loadTemplate("welcome");
    const tokens = { customer_name: "there", email: data.email };
    const subject = renderTemplate(tpl.subject, tokens);
    const body = renderTemplate(tpl.body, tokens);
    await sendMail({
      to: data.email,
      subject,
      html: bodyToHtml(body),
      text: body,
      type: "welcome",
      meta: { source: data.source || "footer" },
    });
  }
);

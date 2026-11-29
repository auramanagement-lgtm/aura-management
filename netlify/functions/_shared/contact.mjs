const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimmedString(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function normalizeContact(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (trimmedString(value.website, 200)) return { spam: true };

  const contact = {
    name: trimmedString(value.name, 120),
    company: trimmedString(value.company, 160),
    email: trimmedString(value.email, 254),
    service: trimmedString(value.service, 160),
    budget: trimmedString(value.budget, 100),
    message: trimmedString(value.message, 5000)
  };

  if (
    !contact.name ||
    !contact.company ||
    !EMAIL_PATTERN.test(contact.email) ||
    !contact.service ||
    !contact.message
  ) {
    return null;
  }

  return contact;
}

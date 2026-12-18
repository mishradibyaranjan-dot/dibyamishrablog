import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
import { template as contactNotificationTemplate } from './contact-notification'
import { template as contactConfirmationTemplate } from './contact-confirmation'
import { template as contactReplyTemplate } from './contact-reply'
import { template as newsletterIssueTemplate } from './newsletter-issue'
import { template as newsletterWelcomeTemplate } from './newsletter-welcome'
import { template as newsletterConfirmTemplate } from './newsletter-confirm'
import { template as securityAlertTemplate } from './security-alert'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'contact-notification': contactNotificationTemplate,
  'contact-confirmation': contactConfirmationTemplate,
  'contact-reply': contactReplyTemplate,
  'newsletter-issue': newsletterIssueTemplate,
  'newsletter-welcome': newsletterWelcomeTemplate,
  'newsletter-confirm': newsletterConfirmTemplate,
  'security-alert': securityAlertTemplate,
}


import axios from 'axios';

interface MSG91Config {
  authKey: string;
  senderId: string;
  route: string;
  dltTemplateId?: string;
}

interface SendSMSOptions {
  mobile: string;
  message: string;
  templateId?: string;
  variables?: Record<string, string>;
}

interface SendSMSResponse {
  success: boolean;
  messageId?: string;
  error?: string;
  rawResponse?: any;
}

interface DeliveryReport {
  messageId: string;
  status: 'delivered' | 'failed' | 'pending' | 'unknown';
  deliveredAt?: string;
  error?: string;
}

export class MSG91Service {
  private config: MSG91Config;
  private baseUrl = 'https://api.msg91.com/api/v5';

  constructor() {
    this.config = {
      authKey: process.env.MSG91_AUTH_KEY || '',
      senderId: process.env.MSG91_SENDER_ID || 'SALONM',
      route: process.env.MSG91_ROUTE || '4', // Transactional route
      dltTemplateId: process.env.MSG91_DLT_TEMPLATE_ID
    };
  }

  /**
   * Check if MSG91 is configured
   */
  isConfigured(): boolean {
    return !!this.config.authKey;
  }

  /**
   * Format phone number for MSG91 (Indian format)
   */
  private formatPhone(phone: string): string {
    // Remove all non-digits
    let cleaned = phone.replace(/\D/g, '');

    // Handle Indian phone numbers
    if (cleaned.length === 10) {
      cleaned = '91' + cleaned;
    } else if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = '91' + cleaned.slice(1);
    } else if (!cleaned.startsWith('91') && cleaned.length === 12) {
      // Already has country code but not 91
      cleaned = '91' + cleaned.slice(2);
    }

    return cleaned;
  }

  /**
   * Send SMS using MSG91 API
   */
  async sendSMS(options: SendSMSOptions): Promise<SendSMSResponse> {
    if (!this.isConfigured()) {
      console.warn('MSG91 not configured, SMS not sent');
      return {
        success: false,
        error: 'MSG91 not configured'
      };
    }

    try {
      const mobile = this.formatPhone(options.mobile);

      // Use Flow API for template-based messages
      if (options.templateId && options.variables) {
        return await this.sendFlowSMS(mobile, options.templateId, options.variables);
      }

      // Use simple send API
      const response = await axios.post(
        `${this.baseUrl}/flow/`,
        {
          template_id: options.templateId || this.config.dltTemplateId,
          sender: this.config.senderId,
          short_url: '0',
          mobiles: mobile,
          VAR1: options.message
        },
        {
          headers: {
            'authkey': this.config.authKey,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data?.type === 'success') {
        return {
          success: true,
          messageId: response.data.request_id,
          rawResponse: response.data
        };
      }

      return {
        success: false,
        error: response.data?.message || 'Unknown error',
        rawResponse: response.data
      };
    } catch (error: any) {
      console.error('MSG91 SMS Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        rawResponse: error.response?.data
      };
    }
  }

  /**
   * Send SMS using MSG91 Flow API (for DLT templates)
   */
  async sendFlowSMS(
    mobile: string,
    templateId: string,
    variables: Record<string, string>
  ): Promise<SendSMSResponse> {
    try {
      // Build the request body for Flow API
      const body: Record<string, any> = {
        template_id: templateId,
        sender: this.config.senderId,
        short_url: '0',
        mobiles: mobile
      };

      // Add variables (VAR1, VAR2, etc.)
      Object.entries(variables).forEach(([key, value], index) => {
        body[`VAR${index + 1}`] = value;
      });

      const response = await axios.post(
        `${this.baseUrl}/flow/`,
        body,
        {
          headers: {
            'authkey': this.config.authKey,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data?.type === 'success') {
        return {
          success: true,
          messageId: response.data.request_id,
          rawResponse: response.data
        };
      }

      return {
        success: false,
        error: response.data?.message || 'Flow API error',
        rawResponse: response.data
      };
    } catch (error: any) {
      console.error('MSG91 Flow SMS Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        rawResponse: error.response?.data
      };
    }
  }

  /**
   * Send bulk SMS
   */
  async sendBulkSMS(
    recipients: Array<{ mobile: string; variables: Record<string, string> }>,
    templateId: string
  ): Promise<SendSMSResponse> {
    try {
      const body = {
        template_id: templateId,
        sender: this.config.senderId,
        short_url: '0',
        recipients: recipients.map(r => ({
          mobiles: this.formatPhone(r.mobile),
          ...Object.fromEntries(
            Object.entries(r.variables).map(([k, v], i) => [`VAR${i + 1}`, v])
          )
        }))
      };

      const response = await axios.post(
        `${this.baseUrl}/flow/`,
        body,
        {
          headers: {
            'authkey': this.config.authKey,
            'Content-Type': 'application/json'
          }
        }
      );

      return {
        success: response.data?.type === 'success',
        messageId: response.data?.request_id,
        error: response.data?.message,
        rawResponse: response.data
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        rawResponse: error.response?.data
      };
    }
  }

  /**
   * Get delivery report for a message
   */
  async getDeliveryReport(messageId: string): Promise<DeliveryReport> {
    try {
      const response = await axios.get(
        `${this.baseUrl}/report?request_id=${messageId}`,
        {
          headers: {
            'authkey': this.config.authKey
          }
        }
      );

      const data = response.data;

      if (data?.report && data.report.length > 0) {
        const report = data.report[0];
        return {
          messageId,
          status: this.mapDeliveryStatus(report.status),
          deliveredAt: report.deliveryTime
        };
      }

      return {
        messageId,
        status: 'unknown'
      };
    } catch (error: any) {
      return {
        messageId,
        status: 'unknown',
        error: error.message
      };
    }
  }

  /**
   * Map MSG91 status to our status
   */
  private mapDeliveryStatus(status: string): DeliveryReport['status'] {
    const statusMap: Record<string, DeliveryReport['status']> = {
      '1': 'delivered',
      '2': 'failed',
      '3': 'pending',
      'DELIVRD': 'delivered',
      'FAILED': 'failed',
      'PENDING': 'pending'
    };
    return statusMap[status] || 'unknown';
  }

  /**
   * Check balance
   */
  async getBalance(): Promise<{ balance: number; error?: string }> {
    try {
      const response = await axios.get(
        `https://api.msg91.com/api/balance.php?authkey=${this.config.authKey}&type=1`
      );

      return {
        balance: parseFloat(response.data) || 0
      };
    } catch (error: any) {
      return {
        balance: 0,
        error: error.message
      };
    }
  }
}

export default MSG91Service;

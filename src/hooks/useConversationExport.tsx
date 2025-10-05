import { useChatHistory } from '@/hooks/useChatHistory';

interface ExportFormat {
  id: string;
  name: string;
  extension: string;
}

const exportFormats: ExportFormat[] = [
  { id: 'json', name: 'JSON', extension: 'json' },
  { id: 'markdown', name: 'Markdown', extension: 'md' },
  { id: 'txt', name: 'Plain Text', extension: 'txt' }
];

export const useConversationExport = () => {
  const { currentConversation, conversations } = useChatHistory();

  const exportToJSON = (conversation: any) => {
    return JSON.stringify(conversation, null, 2);
  };

  const exportToMarkdown = (conversation: any) => {
    let markdown = `# ${conversation.title}\n\n`;
    markdown += `**Created:** ${new Date(conversation.createdAt).toLocaleString()}\n`;
    markdown += `**Last Updated:** ${new Date(conversation.lastUpdated).toLocaleString()}\n\n`;
    
    conversation.messages.forEach((message: any, index: number) => {
      const role = message.role === 'user' ? 'You' : 'PrismAI';
      markdown += `## ${role}\n\n`;
      
      if (message.image && message.role === 'user') {
        markdown += `![User uploaded image](${message.image})\n\n`;
      }
      
      if (message.file) {
        markdown += `📎 **File:** ${message.file.name} (${message.file.type}, ${(message.file.size / 1024).toFixed(1)} KB)\n\n`;
      }
      
      markdown += `${message.content}\n\n`;
      
      if (message.image && message.role === 'assistant') {
        markdown += `![Generated image](${message.image})\n\n`;
      }
      
      if (index < conversation.messages.length - 1) {
        markdown += '---\n\n';
      }
    });
    
    return markdown;
  };

  const exportToText = (conversation: any) => {
    let text = `${conversation.title}\n`;
    text += `Created: ${new Date(conversation.createdAt).toLocaleString()}\n`;
    text += `Last Updated: ${new Date(conversation.lastUpdated).toLocaleString()}\n\n`;
    text += '=' .repeat(50) + '\n\n';
    
    conversation.messages.forEach((message: any, index: number) => {
      const role = message.role === 'user' ? 'You' : 'PrismAI';
      text += `${role}:\n`;
      
      if (message.image && message.role === 'user') {
        text += `[User uploaded image: ${message.image}]\n`;
      }
      
      if (message.file) {
        text += `[File: ${message.file.name} (${message.file.type}, ${(message.file.size / 1024).toFixed(1)} KB)]\n`;
      }
      
      text += `${message.content}\n`;
      
      if (message.image && message.role === 'assistant') {
        text += `[Generated image: ${message.image}]\n`;
      }
      
      if (index < conversation.messages.length - 1) {
        text += '\n' + '-'.repeat(30) + '\n\n';
      }
    });
    
    return text;
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const exportConversation = (format: string, conversation?: any) => {
    const conv = conversation || currentConversation;
    if (!conv) return;

    const timestamp = new Date().toISOString().split('T')[0];
    const safeTitle = conv.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    
    let content: string;
    let mimeType: string;
    let extension: string;

    switch (format) {
      case 'json':
        content = exportToJSON(conv);
        mimeType = 'application/json';
        extension = 'json';
        break;
      case 'markdown':
        content = exportToMarkdown(conv);
        mimeType = 'text/markdown';
        extension = 'md';
        break;
      case 'txt':
        content = exportToText(conv);
        mimeType = 'text/plain';
        extension = 'txt';
        break;
      default:
        throw new Error(`Unsupported format: ${format}`);
    }

    const filename = `prismai_${safeTitle}_${timestamp}.${extension}`;
    downloadFile(content, filename, mimeType);
  };

  const exportAllConversations = (format: string) => {
    const timestamp = new Date().toISOString().split('T')[0];
    let content: string;
    let mimeType: string;
    let extension: string;

    switch (format) {
      case 'json':
        content = JSON.stringify(conversations, null, 2);
        mimeType = 'application/json';
        extension = 'json';
        break;
      case 'markdown':
        content = conversations.map(conv => exportToMarkdown(conv)).join('\n\n' + '='.repeat(80) + '\n\n');
        mimeType = 'text/markdown';
        extension = 'md';
        break;
      case 'txt':
        content = conversations.map(conv => exportToText(conv)).join('\n\n' + '='.repeat(80) + '\n\n');
        mimeType = 'text/plain';
        extension = 'txt';
        break;
      default:
        throw new Error(`Unsupported format: ${format}`);
    }

    const filename = `prismai_all_conversations_${timestamp}.${extension}`;
    downloadFile(content, filename, mimeType);
  };

  return {
    exportFormats,
    exportConversation,
    exportAllConversations
  };
};

import { SiOpenai } from "react-icons/si";
import { HiUser, HiClipboardCopy, HiShare, HiThumbUp, HiThumbDown, HiCheck, HiDocumentText, HiDownload, HiRefresh } from "react-icons/hi";
import { TbCursorText } from "react-icons/tb";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useState } from "react";

const Message = (props: any) => {
  const { message, isStreaming, onRegenerate } = props;
  const { role, content: text } = message;
  
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [copied, setCopied] = useState(false);

  const isUser = role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackErr) {
        console.error('Failed to copy text: ', fallbackErr);
      }
      document.body.removeChild(textArea);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'PrismAI Response',
          text: text,
          url: window.location.href,
        });
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Error sharing: ', err);
          handleCopy(); // Fallback to copy
        }
      }
    } else {
      // Enhanced fallback - create shareable link
      const shareText = `Check out this response from PrismAI:\n\n"${text}"\n\nGenerated at: ${window.location.href}`;
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        handleCopy(); // Final fallback
      }
    }
  };

  const handleLike = () => {
    setLiked(!liked);
    if (disliked) setDisliked(false);
  };

  const handleDislike = () => {
    setDisliked(!disliked);
    if (liked) setLiked(false);
  };

  const handleDownloadImage = async () => {
    if (!message.image) return;
    
    try {
      console.log('Starting download for image:', message.image);
      
      // Use our server-side proxy to avoid CORS issues
      const response = await fetch('/api/download-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageUrl: message.image
        })
      });

      if (!response.ok) {
        throw new Error('Failed to download image');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `prismai-generated-image-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      window.URL.revokeObjectURL(url);
      console.log('Download completed successfully');
      
    } catch (error) {
      console.error('Failed to download image:', error);
      
      // Fallback: Open image in new tab for manual download
      window.open(message.image, '_blank');
    }
  };

  return (
    <div className={`py-4 sm:py-6 ${isUser ? "bg-white dark:bg-gray-900" : "bg-gray-50 dark:bg-gray-800"}`}>
      <div className="max-w-4xl mx-auto px-3 sm:px-4">
        <div className="flex gap-3 sm:gap-4 md:gap-6">
          {/* Avatar */}
          <div className="flex-shrink-0">
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center ${
              isUser ? "bg-gray-800 dark:bg-gray-600" : "bg-green-600"
            }`}>
              {isUser ? (
                <HiUser className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              ) : (
                <SiOpenai className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              )}
            </div>
          </div>
          
          {/* Message Content */}
          <div className="flex-1 space-y-2 overflow-hidden">
            <div className="font-semibold text-sm sm:text-base text-gray-800 dark:text-white">
              {isUser ? "You" : "PrismAI"}
            </div>
            <div className="text-gray-800 dark:text-gray-200 leading-6 sm:leading-7">
              {/* Display image if present */}
              {message.image && (
                <div className="mb-3">
                  <img 
                    src={message.image} 
                    alt={isUser ? "User uploaded image" : "Generated image"} 
                    className="max-w-full sm:max-w-sm max-h-48 sm:max-h-64 rounded-lg border border-gray-200 dark:border-gray-600"
                  />
                </div>
              )}
              
              {/* Display file if present */}
              {message.file && (
                <div className="mb-3 inline-flex items-center gap-2 sm:gap-3 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg px-3 sm:px-4 py-2 sm:py-3 max-w-full sm:max-w-sm">
                  <HiDocumentText className="h-5 w-5 sm:h-6 sm:w-6 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-gray-900 dark:text-white truncate">
                      {message.file.name}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {message.file.type} • {(message.file.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <button
                    className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors touch-manipulation"
                    title="Download file"
                  >
                    <HiDownload className="h-4 w-4" />
                  </button>
                </div>
              )}
              
              {!isUser && text === null ? (
                <TbCursorText className="h-6 w-6 animate-pulse text-gray-400 dark:text-gray-500" />
              ) : isUser ? (
                <div className="whitespace-pre-wrap break-words">{text}</div>
              ) : (
                <div className="text-gray-800 dark:text-gray-200 prose prose-sm max-w-none 
                  prose-headings:font-semibold prose-headings:text-gray-900 dark:prose-headings:text-white
                  prose-p:text-gray-800 dark:prose-p:text-gray-200 prose-p:leading-7 
                  prose-pre:bg-gray-900 prose-pre:text-gray-100 
                  prose-code:text-gray-800 dark:prose-code:text-gray-200 prose-code:bg-gray-100 dark:prose-code:bg-gray-700 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-[''] prose-code:after:content-[''] 
                  prose-strong:text-gray-900 dark:prose-strong:text-white
                  prose-ul:text-gray-800 dark:prose-ul:text-gray-200
                  prose-ol:text-gray-800 dark:prose-ol:text-gray-200
                  prose-li:text-gray-800 dark:prose-li:text-gray-200
                  prose-a:text-blue-600 dark:prose-a:text-blue-400
                  prose-blockquote:text-gray-700 dark:prose-blockquote:text-gray-300
                  prose-th:text-gray-900 dark:prose-th:text-white
                  prose-td:text-gray-800 dark:prose-td:text-gray-200">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {text}
                  </ReactMarkdown>
                  {isStreaming && (
                    <span className="inline-block w-1 h-4 bg-gray-800 dark:bg-gray-200 ml-0.5 animate-pulse" />
                  )}
                </div>
              )}
            </div>
            
            {/* Action Buttons - Only for AI responses */}
            {!isUser && text && text !== null && !isStreaming && (
              <div className="flex items-center gap-1 mt-3 pt-2">
                {/* Copy Button */}
                <button
                  onClick={handleCopy}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    copied 
                      ? 'text-green-600 dark:text-green-400' 
                      : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                  title={copied ? "Copied!" : "Copy"}
                >
                  {copied ? (
                    <HiCheck className="h-4 w-4" />
                  ) : (
                    <HiClipboardCopy className="h-4 w-4" />
                  )}
                </button>
                
                {/* Share Button */}
                <button
                  onClick={handleShare}
                  className="p-2 rounded-md transition-all duration-200 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300"
                  title="Share"
                >
                  <HiShare className="h-4 w-4" />
                </button>
                
                {/* Download Button (only for generated images) */}
                {message.image && !isUser && (
                  <button
                    onClick={handleDownloadImage}
                    className="p-2 rounded-md transition-all duration-200 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300"
                    title="Download image"
                  >
                    <HiDownload className="h-4 w-4" />
                  </button>
                )}
                
                {/* Regenerate Button (only for AI messages) */}
                {!isUser && onRegenerate && (
                  <button
                    onClick={() => onRegenerate(message)}
                    className="p-2 rounded-md transition-all duration-200 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300"
                    title="Regenerate response"
                  >
                    <HiRefresh className="h-4 w-4" />
                  </button>
                )}
                
                {/* Like Button */}
                <button
                  onClick={handleLike}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    liked 
                      ? 'text-green-600 dark:text-green-400' 
                      : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                  title={liked ? "Liked" : "Good response"}
                >
                  <HiThumbUp className="h-4 w-4" />
                </button>
                
                {/* Dislike Button */}
                <button
                  onClick={handleDislike}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    disliked 
                      ? 'text-red-600 dark:text-red-400' 
                      : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                  title={disliked ? "Disliked" : "Bad response"}
                >
                  <HiThumbDown className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Message;

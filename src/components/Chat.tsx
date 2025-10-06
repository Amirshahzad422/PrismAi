import { useEffect, useRef, useState } from "react";
import { RxHamburgerMenu } from "react-icons/rx";
import useAnalytics from "@/hooks/useAnalytics";
import useAutoResizeTextArea from "@/hooks/useAutoResizeTextArea";
import Message from "./Message";
import { DEFAULT_OPENAI_MODEL, AVAILABLE_MODELS } from "@/shared/Constants";
import { HiOutlinePlus } from "react-icons/hi";
import ModelSelector from "@/components/ModelSelector";
import { OpenAIModel } from "@/types/Model";
import { HiOutlineArrowUp, HiOutlinePencil, HiOutlinePhotograph, HiOutlinePresentationChartLine, HiOutlineUser, HiPaperClip, HiX, HiDocumentText, HiCamera, HiMicrophone, HiFolder, HiOutlineMoon, HiOutlineSun, HiDownload, HiOutlineEye } from "react-icons/hi";
import { useChatHistory } from "@/hooks/useChatHistory";
import { useTheme } from "@/hooks/useTheme";
import { useConversationExport } from "@/hooks/useConversationExport";
import { MessageSkeleton } from "./Skeleton";

const LOCAL_STORAGE_KEY = "chat_conversation_history_v1";

interface ChatProps {
  toggleComponentVisibility: () => void;
}

const Chat = ({ toggleComponentVisibility }: ChatProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [message, setMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState<OpenAIModel>(DEFAULT_OPENAI_MODEL);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [speechRecognition, setSpeechRecognition] = useState<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [isStreamingActive, setIsStreamingActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [imageProcessing, setImageProcessing] = useState(false);
  
  const { trackEvent } = useAnalytics();
  const textAreaRef = useAutoResizeTextArea();
  const bottomOfChatRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const {
    currentConversation,
    createNewConversation,
    updateCurrentConversation
  } = useChatHistory();

  const { theme, toggleTheme } = useTheme();
  const { exportConversation } = useConversationExport();

  const conversation = currentConversation?.messages || [];
  const showEmptyChat = !currentConversation || conversation.length === 0;

  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.style.height = "24px";
      textAreaRef.current.style.height = `${textAreaRef.current.scrollHeight}px`;
    }
  }, [message, textAreaRef]);

  useEffect(() => {
    if (bottomOfChatRef.current) {
      bottomOfChatRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      if (speechRecognition) {
        speechRecognition.stop();
      }
    };
  }, [cameraStream, speechRecognition]);

  const sendMessage = async (e: any) => {
    e.preventDefault();
    setErrorMessage("");

    if (message.length < 1 && !selectedImage && !selectedFile) {
      setErrorMessage("Please enter a message or attach a file.");
      return;
    }

    // Check if image is attached but vision model is not selected
    if (selectedImage && selectedModel.type !== 'vision') {
      setErrorMessage("Please select GPT-4o to analyze images. The model will switch automatically.");
      // Auto-switch to vision model
      const visionModel = AVAILABLE_MODELS.find(model => model.type === 'vision');
      if (visionModel) {
        setSelectedModel(visionModel);
      }
      return;
    }

    trackEvent("send.message", { 
      message: message, 
      hasImage: selectedImage ? "true" : "false",
      hasFile: selectedFile ? "true" : "false",
      model: selectedModel.name
    });
    setIsLoading(true);

    // Create new conversation if none exists
    if (!currentConversation) {
      createNewConversation();
    }

    // Prepare message content - handle images for vision models
    let messageContent = message;
    let imageData = null;

    // If we have an image and the model supports vision, convert it to base64
    if (selectedImage && selectedModel.type === 'vision') {
      try {
        imageData = await convertImageToBase64(selectedImage);
        // For vision models, include image data in the message
        messageContent = message || "Please analyze this image";
      } catch (error) {
        console.error('Error converting image to base64:', error);
        setErrorMessage("Failed to process image. Please try again.");
        setIsLoading(false);
        return;
      }
    }

    // Add user message to conversation
    const userMessage = { 
      role: "user", 
      content: messageContent,
      image: imagePreview || undefined, // Store image preview for display
      imageData: imageData || undefined, // Store base64 image data for API
      file: selectedFile ? {
        name: selectedFile.name,
        type: selectedFile.type,
        size: selectedFile.size
      } : undefined
    };
    const updatedConversation = [...conversation, userMessage];
    updateCurrentConversation(updatedConversation);
    setMessage("");
    removeImage(); // Clear image after sending
    removeFile(); // Clear file after sending

    try {
      const response = await fetch('/api/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: updatedConversation,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to get response from OpenAI");
      }

      const data = await response.json();
      
      // Handle image generation response
      if (data.type === "image") {
        const assistantMessage = { 
          role: "assistant", 
          content: data.message,
          image: data.imageUrl
        };
        updateCurrentConversation([...updatedConversation, assistantMessage]);
        setIsLoading(false);
        return;
      }
      
      // Handle regular text response
      const fullMessage = data.message;
      
      // Add placeholder message for streaming
      const assistantMessage = { role: "assistant", content: "" };
      updateCurrentConversation([...updatedConversation, assistantMessage]);
      setIsLoading(false);
      setIsStreamingActive(true);
      
      // Stream the response character by character
      let displayedText = "";
      streamText(
        fullMessage, 
        (chunk) => {
          displayedText += chunk;
          updateCurrentConversation([...updatedConversation, { role: "assistant", content: displayedText }]);
        },
        () => {
          // Streaming complete
          setIsStreamingActive(false);
        }
      );
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage(error instanceof Error ? error.message : "An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  const clearConversation = () => {
    createNewConversation();
    setErrorMessage("");
  };

  const handleModelChange = (model: OpenAIModel) => {
    setSelectedModel(model);
    setErrorMessage("");
  };

  const handleRegenerate = async (messageToRegenerate: any) => {
    if (!currentConversation || isLoading) return;

    // Find the index of the message to regenerate
    const messageIndex = conversation.findIndex(msg => msg === messageToRegenerate);
    if (messageIndex === -1 || messageIndex === 0) return; // Can't regenerate first message or not found

    // Get all messages up to (but not including) the message to regenerate
    const conversationUpToMessage = conversation.slice(0, messageIndex);
    
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch('/api/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: conversationUpToMessage,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to get response from OpenAI");
      }

      const data = await response.json();
      
      // Handle image generation response
      if (data.type === "image") {
        const assistantMessage = { 
          role: "assistant", 
          content: data.message,
          image: data.imageUrl
        };
        const newConversation = [...conversationUpToMessage, assistantMessage];
        updateCurrentConversation(newConversation);
        setIsLoading(false);
        return;
      }
      
      // Handle regular text response with streaming
      const fullMessage = data.message;
      
      // Add placeholder message for streaming
      const assistantMessage = { role: "assistant", content: "" };
      let newConversation = [...conversationUpToMessage, assistantMessage];
      updateCurrentConversation(newConversation);
      setIsLoading(false);
      setIsStreamingActive(true);
      
      // Stream the response character by character
      let displayedText = "";
      streamText(
        fullMessage, 
        (chunk) => {
          displayedText += chunk;
          const updatedConversation = [...conversationUpToMessage, { role: "assistant", content: displayedText }];
          updateCurrentConversation(updatedConversation);
        },
        () => {
          // Streaming complete
          setIsStreamingActive(false);
        }
      );
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage(error instanceof Error ? error.message : "An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  const handleChipClick = (chipLabel: string) => {
    setMessage(chipLabel);
    if (textAreaRef.current) {
      textAreaRef.current.focus();
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate image
      const validationError = validateImage(file);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }
      
      // Check if file is an image
      if (file.type.startsWith('image/')) {
        try {
          setErrorMessage("");
          setImageProcessing(true);
          
          // Compress image for better performance
          const compressedFile = await compressImage(file);
          setSelectedImage(compressedFile);
          
          // Auto-switch to vision model if image is uploaded and current model doesn't support vision
          if (selectedModel.type !== 'vision' && selectedModel.type !== 'image') {
            const visionModel = AVAILABLE_MODELS.find(model => model.type === 'vision');
            if (visionModel) {
              setSelectedModel(visionModel);
            }
          }
          
          // Create preview
          const reader = new FileReader();
          reader.onload = (e) => {
            setImagePreview(e.target?.result as string);
          };
          reader.readAsDataURL(compressedFile);
          setShowAttachmentMenu(false);
          setImageProcessing(false);
        } catch (error) {
          console.error('Image processing error:', error);
          setErrorMessage("Failed to process image. Please try again.");
          setImageProcessing(false);
        }
      } else {
        setErrorMessage("Please select an image file.");
      }
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setShowAttachmentMenu(false);
    }
  };

  const handleCameraCapture = async () => {
    try {
      setCameraLoading(true);
      setCameraError(null);
      setErrorMessage("");
      
      if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
        // Request camera access with better constraints
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'environment', // Prefer back camera
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 }
          },
          audio: false
        });
        
        setCameraStream(stream);
        setShowCameraModal(true);
        setShowAttachmentMenu(false);
        
        // Set up video element with proper event handling
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch((err) => {
              console.error('Video play error:', err);
              setCameraError('Failed to start camera preview');
            });
          }
        }, 100);
        
        setCameraLoading(false);
      } else {
        // Fallback to file input
        setCameraLoading(false);
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.capture = 'environment';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            handleImageUpload({ target: { files: [file] } } as any);
          }
        };
        input.click();
      }
      setShowAttachmentMenu(false);
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraLoading(false);
      
      if (err.name === 'NotAllowedError') {
        setCameraError("Camera access denied. Please allow camera permissions and try again.");
      } else if (err.name === 'NotFoundError') {
        setCameraError("No camera found. Please check if your device has a camera.");
      } else if (err.name === 'NotReadableError') {
        setCameraError("Camera is already in use by another application.");
      } else {
        setCameraError("Failed to access camera. Please try again.");
      }
      
      // Fallback to file input
      setTimeout(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.capture = 'environment';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            handleImageUpload({ target: { files: [file] } } as any);
          }
        };
        input.click();
      }, 1000);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && cameraStream) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Draw current video frame to canvas
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convert canvas to blob
        canvas.toBlob(async (blob) => {
          if (blob) {
            // Create file from blob
            const file = new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
            
            try {
              setImageProcessing(true);
              // Compress the captured image
              const compressedFile = await compressImage(file);
              
              // Set as selected image
              setSelectedImage(compressedFile);
              
              // Auto-switch to vision model if image is captured and current model doesn't support vision
              if (selectedModel.type !== 'vision' && selectedModel.type !== 'image') {
                const visionModel = AVAILABLE_MODELS.find(model => model.type === 'vision');
                if (visionModel) {
                  setSelectedModel(visionModel);
                }
              }
              
              // Create preview
              const reader = new FileReader();
              reader.onload = (e) => {
                setImagePreview(e.target?.result as string);
              };
              reader.readAsDataURL(compressedFile);
              
              // Close camera modal
              closeCameraModal();
              setImageProcessing(false);
            } catch (error) {
              console.error('Image processing error:', error);
              setErrorMessage("Failed to process captured image. Please try again.");
              setImageProcessing(false);
            }
          }
        }, 'image/jpeg', 0.9);
      }
    }
  };

  const closeCameraModal = () => {
    // Stop camera stream
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowCameraModal(false);
    setCameraLoading(false);
    setCameraError(null);
  };

  const handleVoiceRecording = async () => {
    if (!isRecording && !isListening) {
      try {
        // Try Web Speech API first for real-time transcription
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
          const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          const recognition = new SpeechRecognition();
          
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';
          
          recognition.onstart = () => {
            setIsListening(true);
            setShowAttachmentMenu(false);
            console.log('Speech recognition started...');
          };
          
          recognition.onresult = (event: any) => {
            let interimTranscript = '';
            let finalTranscript = '';
            
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const transcript = event.results[i][0].transcript;
              if (event.results[i].isFinal) {
                finalTranscript += transcript;
              } else {
                interimTranscript += transcript;
              }
            }
            
            if (finalTranscript) {
              setMessage(prev => prev + (prev ? ' ' : '') + finalTranscript);
            }
          };
          
          recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            setErrorMessage(`Speech recognition error: ${event.error}`);
            setIsListening(false);
          };
          
          recognition.onend = () => {
            setIsListening(false);
            console.log('Speech recognition ended...');
          };
          
          setSpeechRecognition(recognition);
          recognition.start();
          
        } else {
          // Fallback to MediaRecorder for audio recording
          const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              sampleRate: 44100
            }
          });
          
          const recorder = new MediaRecorder(stream, {
            mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
          });
          
          const chunks: Blob[] = [];

          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
              chunks.push(event.data);
            }
          };

          recorder.onstop = async () => {
            const audioBlob = new Blob(chunks, { 
              type: recorder.mimeType 
            });
            
            // Convert audio to text (placeholder - you'd integrate with a speech-to-text service)
            const audioText = await processAudioToText(audioBlob);
            
            // Add the transcribed text to the message
            if (audioText) {
              setMessage(prev => prev + (prev ? ' ' : '') + audioText);
            } else {
              setMessage(prev => prev + (prev ? ' ' : '') + '[Voice message recorded]');
            }
            
            setAudioChunks([]);
            
            // Stop all tracks to release the microphone
            stream.getTracks().forEach(track => track.stop());
          };

          recorder.onerror = (event) => {
            console.error('Recording error:', event);
            setErrorMessage('Recording failed. Please try again.');
            setIsRecording(false);
          };

          setMediaRecorder(recorder);
          setAudioChunks(chunks);
          recorder.start(1000); // Collect data every second
          setIsRecording(true);
          setShowAttachmentMenu(false);
          
          console.log('Audio recording started...');
        }
      } catch (err) {
        console.error('Microphone access error:', err);
        setErrorMessage("Microphone access denied. Please check your browser permissions and try again.");
      }
    } else {
      // Stop recording/listening
      if (isListening && speechRecognition) {
        speechRecognition.stop();
        setSpeechRecognition(null);
        setIsListening(false);
        console.log('Speech recognition stopped...');
      } else if (isRecording && mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        setIsRecording(false);
        setMediaRecorder(null);
        console.log('Audio recording stopped...');
      }
    }
  };

  // Placeholder function for speech-to-text processing
  const processAudioToText = async (audioBlob: Blob): Promise<string> => {
    // This is where you would integrate with a speech-to-text service
    // For now, we'll return a placeholder
    
    // You could integrate with services like:
    // - Web Speech API (if supported)
    // - Google Cloud Speech-to-Text
    // - Azure Speech Services
    // - AWS Transcribe
    // - OpenAI Whisper API
    
    try {
      // Check if Web Speech API is available
      if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        // Note: Web Speech API works differently - it's for real-time recognition
        // For blob processing, you'd need a different approach
        return "Voice message transcribed"; // Placeholder
      }
      
      // For now, return a placeholder
      return `[Voice recording ${new Date().toLocaleTimeString()}]`;
    } catch (error) {
      console.error('Speech-to-text error:', error);
      return '[Voice recording - transcription failed]';
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
  };

  // Helper function to compress image
  const compressImage = (file: File, maxSizeKB: number = 500): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img;
        const maxDimension = 1024;
        
        if (width > height && width > maxDimension) {
          height = (height * maxDimension) / width;
          width = maxDimension;
        } else if (height > maxDimension) {
          width = (width * maxDimension) / height;
          height = maxDimension;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob((blob) => {
          if (blob) {
            const compressedFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now()
            });
            resolve(compressedFile);
          } else {
            resolve(file);
          }
        }, 'image/jpeg', 0.8);
      };
      
      img.src = URL.createObjectURL(file);
    });
  };

  // Helper function to validate image
  const validateImage = (file: File): string | null => {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    
    if (!allowedTypes.includes(file.type)) {
      return "Please select a valid image file (JPG, PNG, GIF, WebP).";
    }
    
    if (file.size > maxSize) {
      return "Image size must be less than 10MB.";
    }
    
    return null;
  };

  // Helper function to convert image file to base64
  const convertImageToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result);
      };
      reader.onerror = () => {
        reject(new Error('Failed to read image file'));
      };
      reader.readAsDataURL(file);
    });
  };

  // Helper function to generate conversation title
  const generateConversationTitle = (messages: any[]): string => {
    const userMessage = messages.find(msg => msg.role === 'user');
    if (!userMessage) return 'New conversation';
    
    let title = userMessage.content || 'New conversation';
    
    // Fix common spelling errors
    title = title.replace(/discribe/gi, 'describe');
    title = title.replace(/recieve/gi, 'receive');
    title = title.replace(/seperate/gi, 'separate');
    title = title.replace(/occured/gi, 'occurred');
    title = title.replace(/begining/gi, 'beginning');
    
    // Truncate if too long
    if (title.length > 50) {
      title = title.substring(0, 47) + '...';
    }
    
    return title;
  };

  const streamText = (text: string, callback: (chunk: string) => void, onComplete: () => void) => {
    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        // Stream 2-5 characters at a time for more natural flow
        const chunkSize = Math.floor(Math.random() * 4) + 2;
        const chunk = text.slice(index, index + chunkSize);
        callback(chunk);
        index += chunkSize;
      } else {
        clearInterval(interval);
        onComplete();
      }
    }, 20); // Adjust speed here (lower = faster)
  };

  const canSend = message.length > 0 || selectedImage !== null || selectedFile !== null;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900 flex-1">
      {/* Header */}
      <div className="sticky top-0 z-20 flex items-center justify-between px-3 sm:px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:supports-[backdrop-filter]:bg-gray-900/80">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={toggleComponentVisibility}
            className="md:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200 touch-manipulation"
          >
            <RxHamburgerMenu className="h-5 w-5 text-gray-700 dark:text-gray-300" />
          </button>
          <div className="flex items-center gap-1 sm:gap-2">
            <img src="/logo.png" alt="PrismAI Logo" className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg object-contain" />
            <h1 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">PrismAI</h1>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3">
          <button
            onClick={toggleTheme}
            className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200 touch-manipulation"
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? (
              <HiOutlineMoon className="h-4 w-4 sm:h-5 sm:w-5 text-gray-700 dark:text-gray-300" />
            ) : (
              <HiOutlineSun className="h-4 w-4 sm:h-5 sm:w-5 text-gray-700 dark:text-gray-300" />
            )}
          </button>
          <ModelSelector selectedModel={selectedModel} onModelChange={handleModelChange} hasImage={!!selectedImage} />
          {!showEmptyChat && (
            <>
              <button 
                onClick={() => exportConversation('markdown')}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors touch-manipulation"
                title="Export conversation"
              >
                <HiDownload className="h-4 w-4" />
                <span className="hidden lg:inline">Export</span>
              </button>
            <button 
              onClick={createNewConversation}
                className="inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm hover:bg-blue-700 transition-colors touch-manipulation"
            >
              <HiOutlinePlus className="h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
            </>
          )}
        </div>
      </div>

      {/* Image Processing Loading */}
      {imageProcessing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 flex items-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="text-gray-900 dark:text-white">Processing image...</span>
          </div>
        </div>
      )}

      {/* Image Analysis Suggestions */}
      {showEmptyChat && selectedImage && selectedModel.type === 'vision' && (
        <div className="w-full flex justify-center px-4 mb-6">
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl">
            <span className="text-sm text-gray-600 dark:text-gray-400 mb-2 w-full text-center">
              Try asking about your image:
            </span>
            {[
              { label: "Describe this image", icon: HiOutlinePencil, color: "text-blue-500" },
              { label: "What do you see?", icon: HiOutlineEye, color: "text-green-500" },
              { label: "Identify objects", icon: HiOutlinePresentationChartLine, color: "text-purple-500" },
              { label: "Analyze the scene", icon: HiOutlineUser, color: "text-orange-500" },
            ].map((chip) => (
              <button 
                key={chip.label} 
                onClick={() => handleChipClick(chip.label)}
                className="px-3 sm:px-4 py-2 rounded-full border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs sm:text-sm hover:bg-gray-50 dark:hover:bg-gray-700 inline-flex items-center gap-2 transition-colors touch-manipulation"
              >
                <chip.icon className={`h-3 w-3 sm:h-4 sm:w-4 ${chip.color}`} />
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty hero state - CENTERED */}
      {showEmptyChat ? (
        <div className="flex-1 flex flex-col justify-center items-center min-h-0">
          <div className="mb-8 text-center">
            <h2 className="text-3xl md:text-4xl text-gray-900 dark:text-white mb-2 font-normal">What can I help with?</h2>
          </div>
          
          {/* Input Form - Properly Centered */}
          <div className="w-full flex justify-center mb-8 px-4">
            <div className="w-full max-w-3xl">
            <form onSubmit={sendMessage} className="relative">
                  {/* File Previews */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {/* Recording Indicator */}
                    {(isRecording || isListening) && (
                      <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                        <span className="text-sm text-red-600 dark:text-red-400">
                          {isListening ? 'Listening... Speak now' : 'Recording... Click the microphone to stop'}
                        </span>
                      </div>
                    )}

                    {/* Image Preview */}
                    {imagePreview && (
                      <div className="relative inline-block">
                        <img 
                          src={imagePreview} 
                          alt="Image uploaded for analysis" 
                          className="max-w-xs max-h-32 rounded-lg border border-gray-200 dark:border-gray-600"
                          role="img"
                          aria-label="Uploaded image ready for analysis"
                        />
                        <button
                          type="button"
                          onClick={removeImage}
                          className="absolute -top-2 -right-2 bg-gray-800 text-white rounded-full p-1 hover:bg-gray-900 transition-colors"
                          aria-label="Remove uploaded image"
                        >
                          <HiX className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                    
                    {/* File Preview */}
                    {selectedFile && (
                      <div className="relative inline-flex items-center gap-2 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2">
                        <HiDocumentText className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-sm text-gray-700 dark:text-gray-300 max-w-32 truncate">
                          {selectedFile.name}
                        </span>
                        <button
                          type="button"
                          onClick={removeFile}
                          className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                        >
                          <HiX className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-end bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-3xl px-4 py-3 shadow-sm focus-within:ring-1 focus-within:ring-gray-300 dark:focus-within:ring-gray-500 focus-within:border-gray-300 dark:focus-within:border-gray-500 transition-all duration-200">
                <textarea
                  ref={textAreaRef}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setErrorMessage("");
                  }}
                  placeholder={
                    selectedModel.type === "image" 
                      ? "Create an image of..." 
                      : selectedModel.type === "vision" && selectedImage
                      ? "Ask about this image..."
                      : "Message PrismAI"
                  }
                      className="flex-1 bg-transparent text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 px-2 py-2 resize-none max-h-40 text-base border-none outline-none leading-6"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      if (canSend && !isLoading) {
                        sendMessage(e);
                      }
                    } else if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (canSend && !isLoading) {
                      sendMessage(e);
                      }
                    }
                  }}
                />
                
                {/* Right side controls */}
                <div className="flex items-center gap-1 ml-2">
                    {/* Attachment Menu */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
                        className="flex items-center justify-center p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        title="Attach files"
                      >
                        <HiPaperClip className="h-4 w-4" />
                      </button>
                      
                      {/* Attachment Dropdown */}
                      {showAttachmentMenu && (
                        <div className="absolute bottom-full mb-2 right-0 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-600 py-2 z-50 min-w-48">
                          {/* Image Upload */}
                          <label className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                            <HiOutlinePhotograph className="h-5 w-5 text-blue-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Upload Image</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              className="hidden"
                            />
                          </label>
                          
                          {/* File Upload */}
                          <label className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                            <HiDocumentText className="h-5 w-5 text-green-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Upload Document</span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.txt,.csv,.xlsx"
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                          </label>
                          
                          {/* Camera Capture */}
                          <button
                            onClick={handleCameraCapture}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors w-full text-left"
                          >
                            <HiCamera className="h-5 w-5 text-purple-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Take Photo</span>
                          </button>
                          
                          {/* Voice Recording */}
                          <button
                            onClick={handleVoiceRecording}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors w-full text-left"
                          >
                            <HiMicrophone className={`h-5 w-5 ${
                              isListening ? 'text-blue-500 animate-pulse' : 
                              isRecording ? 'text-red-500 animate-pulse' : 
                              'text-orange-500'
                            }`} />
                            <span className="text-sm text-gray-700 dark:text-gray-300">
                              {isListening ? 'Stop Listening' : isRecording ? 'Stop Recording' : 'Record Voice'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                <button
                  type="submit"
                  disabled={isLoading || !canSend}
                  className="p-2 rounded-full bg-gray-900 dark:bg-gray-700 text-white hover:bg-gray-800 dark:hover:bg-gray-600 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:text-gray-400 dark:disabled:text-gray-500 transition-colors"
                  aria-label="Send message"
                >
                  <HiOutlineArrowUp className="h-4 w-4" />
                </button>
                </div>
              </div>
            </form>
            </div>
          </div>

          {/* Suggestion chips */}
          <div className="w-full flex justify-center px-4">
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl">
            {[
              { label: "Make a plan", icon: HiOutlinePencil, color: "text-blue-500" },
              { label: "Create image", icon: HiOutlinePhotograph, color: "text-purple-500" },
              { label: "Analyze data", icon: HiOutlinePresentationChartLine, color: "text-green-500" },
              { label: "Help me write", icon: HiOutlineUser, color: "text-orange-500" },
            ].map((chip) => (
              <button 
                key={chip.label} 
                onClick={() => handleChipClick(chip.label)}
                className="px-3 sm:px-4 py-2 rounded-full border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs sm:text-sm hover:bg-gray-50 dark:hover:bg-gray-700 inline-flex items-center gap-2 transition-colors touch-manipulation"
              >
                <chip.icon className={`h-3 w-3 sm:h-4 sm:w-4 ${chip.color}`} />
                {chip.label}
              </button>
            ))}
            </div>
          </div>

          {errorMessage && (
            <div className="mt-4 w-full flex justify-center px-4">
              <div className="w-full max-w-3xl">
                <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-3">
              {errorMessage}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Chat Messages - CENTERED */}
          <div className="flex-1 overflow-y-auto">
            <div className="w-full">
              {conversation.map((message, index) => (
                <Message 
                  key={index} 
                  message={message} 
                  isStreaming={isStreamingActive && index === conversation.length - 1 && message.role === "assistant"}
                  onRegenerate={message.role === "assistant" ? handleRegenerate : undefined}
                />
              ))}
              {isLoading && <MessageSkeleton />}
            </div>
            <div ref={bottomOfChatRef} />
          </div>

          {/* Input Area (active chat) - CENTERED */}
          <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
            <div className="max-w-3xl mx-auto px-4 py-4">
              <form onSubmit={sendMessage} className="relative">
                {/* File Previews */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {/* Recording Indicator */}
                  {(isRecording || isListening) && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      <span className="text-sm text-red-600 dark:text-red-400">
                        {isListening ? 'Listening... Speak now' : 'Recording... Click the microphone to stop'}
                      </span>
                    </div>
                  )}

                  {/* Image Preview */}
                  {imagePreview && (
                    <div className="relative inline-block">
                      <img 
                        src={imagePreview} 
                        alt="Image uploaded for analysis" 
                        className="max-w-xs max-h-32 rounded-lg border border-gray-200 dark:border-gray-600"
                        role="img"
                        aria-label="Uploaded image ready for analysis"
                      />
                      <button
                        type="button"
                        onClick={removeImage}
                        className="absolute -top-2 -right-2 bg-gray-800 text-white rounded-full p-1 hover:bg-gray-900 transition-colors"
                        aria-label="Remove uploaded image"
                      >
                        <HiX className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  
                  {/* File Preview */}
                  {selectedFile && (
                    <div className="relative inline-flex items-center gap-2 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2">
                      <HiDocumentText className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                      <span className="text-sm text-gray-700 dark:text-gray-300 max-w-32 truncate">
                        {selectedFile.name}
                      </span>
                      <button
                        type="button"
                        onClick={removeFile}
                        className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                      >
                        <HiX className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                
                <div className="flex items-end bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-3xl px-4 py-3 shadow-sm focus-within:ring-1 focus-within:ring-gray-300 dark:focus-within:ring-gray-500 focus-within:border-gray-300 dark:focus-within:border-gray-500 transition-all duration-200">
                  <textarea
                    ref={textAreaRef}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      setErrorMessage("");
                    }}
                    placeholder={
                    selectedModel.type === "image" 
                      ? "Create an image of..." 
                      : selectedModel.type === "vision" && selectedImage
                      ? "Ask about this image..."
                      : "Message PrismAI"
                  }
                    className="flex-1 bg-transparent text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 px-2 py-2 resize-none max-h-40 text-base border-none outline-none leading-6"
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        if (canSend && !isLoading) {
                          sendMessage(e);
                        }
                      } else if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (canSend && !isLoading) {
                        sendMessage(e);
                        }
                      }
                    }}
                  />
                  
                  {/* Right side controls */}
                  <div className="flex items-center gap-1 ml-2">
                    {/* Attachment Menu */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
                        className="flex items-center justify-center p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        title="Attach files"
                      >
                        <HiPaperClip className="h-4 w-4" />
                      </button>
                      
                      {/* Attachment Dropdown */}
                      {showAttachmentMenu && (
                        <div className="absolute bottom-full mb-2 right-0 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-600 py-2 z-50 min-w-48">
                          {/* Image Upload */}
                          <label className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                            <HiOutlinePhotograph className="h-5 w-5 text-blue-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Upload Image</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              className="hidden"
                            />
                          </label>
                          
                          {/* File Upload */}
                          <label className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                            <HiDocumentText className="h-5 w-5 text-green-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Upload Document</span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.txt,.csv,.xlsx"
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                          </label>
                          
                          {/* Camera Capture */}
                          <button
                            onClick={handleCameraCapture}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors w-full text-left"
                          >
                            <HiCamera className="h-5 w-5 text-purple-500" />
                            <span className="text-sm text-gray-700 dark:text-gray-300">Take Photo</span>
                          </button>
                          
                          {/* Voice Recording */}
                          <button
                            onClick={handleVoiceRecording}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors w-full text-left"
                          >
                            <HiMicrophone className={`h-5 w-5 ${
                              isListening ? 'text-blue-500 animate-pulse' : 
                              isRecording ? 'text-red-500 animate-pulse' : 
                              'text-orange-500'
                            }`} />
                            <span className="text-sm text-gray-700 dark:text-gray-300">
                              {isListening ? 'Stop Listening' : isRecording ? 'Stop Recording' : 'Record Voice'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Send Button */}
                  <button
                    type="submit"
                    disabled={isLoading || !canSend}
                      className="p-2 rounded-full bg-gray-900 dark:bg-gray-700 text-white hover:bg-gray-800 dark:hover:bg-gray-600 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:text-gray-400 dark:disabled:text-gray-500 transition-colors"
                    aria-label="Send message"
                  >
                    <HiOutlineArrowUp className="h-4 w-4" />
                  </button>
                  </div>
                </div>
              </form>

              {errorMessage && (
                <div className="mt-3 text-red-600 dark:text-red-400 text-sm text-center bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-2">
                  {errorMessage}
                </div>
              )}

              <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 text-center">
                PrismAI can make mistakes. Check important info.
              </div>
            </div>
          </div>
        </>
      )}

      {/* Camera Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-md">
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Take Photo</h3>
              <button
                onClick={closeCameraModal}
                className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 touch-manipulation p-1"
              >
                <HiX className="h-6 w-6" />
              </button>
            </div>
            
            <div className="relative p-4">
              {cameraLoading && (
                <div className="w-full h-64 sm:h-80 bg-gray-900 rounded-lg flex items-center justify-center">
                  <div className="text-center text-white">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
                    <p className="text-sm">Starting camera...</p>
                  </div>
                </div>
              )}
              
              {cameraError && (
                <div className="w-full h-64 sm:h-80 bg-gray-900 rounded-lg flex items-center justify-center">
                  <div className="text-center text-white p-4">
                    <div className="text-red-400 mb-2">⚠️</div>
                    <p className="text-sm mb-4">{cameraError}</p>
                    <button
                      onClick={() => {
                        setCameraError(null);
                        handleCameraCapture();
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm touch-manipulation"
                    >
                      Try Again
                    </button>
                  </div>
                </div>
              )}
              
              {!cameraLoading && !cameraError && (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-64 sm:h-80 bg-gray-900 rounded-lg object-cover"
                  onLoadedMetadata={() => {
                    console.log('Video metadata loaded');
                  }}
                  onCanPlay={() => {
                    console.log('Video can play');
                  }}
                  onError={(e) => {
                    console.error('Video error:', e);
                    setCameraError('Failed to load camera feed');
                  }}
                />
              )}
              
              <canvas
                ref={canvasRef}
                className="hidden"
              />
            </div>
            
            <div className="flex justify-center gap-4 p-4">
              <button
                onClick={closeCameraModal}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors touch-manipulation rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={capturePhoto}
                disabled={cameraLoading || !!cameraError}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 touch-manipulation disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <HiCamera className="h-5 w-5" />
                <span className="hidden sm:inline">Capture Photo</span>
                <span className="sm:hidden">Capture</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;

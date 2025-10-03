import { useState, useRef, useEffect } from 'react';
import { HiChevronDown, HiCheck } from 'react-icons/hi';
import { OpenAIModel } from '@/types/Model';
import { AVAILABLE_MODELS } from '@/shared/Constants';

interface ModelSelectorProps {
  selectedModel: OpenAIModel;
  onModelChange: (model: OpenAIModel) => void;
}

const ModelSelector = ({ selectedModel, onModelChange }: ModelSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors text-sm font-medium text-gray-700"
      >
        <span>{selectedModel.name}</span>
        <HiChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 right-0 w-64 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
          <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
            Select Model
          </div>
          {AVAILABLE_MODELS.filter(model => model.available).map((model) => (
            <button
              key={model.id}
              onClick={() => {
                onModelChange(model);
                setIsOpen(false);
              }}
              className="w-full px-3 py-2.5 text-left hover:bg-gray-50 flex items-center justify-between group transition-colors"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900">{model.name}</span>
                {model.type && (
                  <span className="text-xs text-gray-500 mt-0.5">
                    {model.type === 'image' ? 'Image Generation' : model.type === 'vision' ? 'Vision & Chat' : 'Chat'}
                  </span>
                )}
              </div>
              {selectedModel.id === model.id && (
                <HiCheck className="h-5 w-5 text-blue-600" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ModelSelector;

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { generateProductionBible, generateScenesFromBible } from './geminiService';
import ControlPanel from './components/ControlPanel';
import LogoIcon from './components/icons/LogoIcon';
import { ScenePrompt, ProductionBible } from './types';

export const safeJsonParse = (jsonString: string): any => {
    try {
        // Attempt to parse directly
        return JSON.parse(jsonString);
    } catch (e) {
        console.warn("Initial JSON.parse failed. Attempting to clean and re-parse.", { error: e, string: jsonString });
        
        // Remove markdown code blocks if present
        let cleanedString = jsonString.trim();
        const markdownMatch = cleanedString.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (markdownMatch && markdownMatch[1]) {
            cleanedString = markdownMatch[1].trim();
        }

        // Attempt to fix trailing commas which are a common error
        const cleanedForCommas = cleanedString.replace(/,\s*([}\]])/g, '$1');

        try {
            return JSON.parse(cleanedForCommas);
        } catch (e2) {
             // If it still fails, the JSON is genuinely malformed.
             throw new Error(`Phản hồi của AI chứa JSON không hợp lệ không thể tự động sửa. Lỗi gốc: ${(e2 as Error).message}`);
        }
    }
}

interface ErrorDetails {
  context: string;
  message: string;
}

type AutomationStatus = 'idle' | 'running' | 'paused' | 'finished';

const ErrorDisplay: React.FC<{ error: ErrorDetails; onDismiss: () => void }> = ({ error, onDismiss }) => (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
        <div className="bg-transparent border-2 border-blue-500/50 rounded-xl p-1 shadow-2xl">
            <div className="bg-[#2D0D0D] border border-red-700 rounded-lg p-6 max-w-lg w-full">
                <h3 className="text-xl font-bold text-red-300 mb-4 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.21 3.03-1.742 3.03H4.42c-1.532 0-2.492-1.696-1.742-3.03l5.58-9.92zM10 13a1 1 0 110-2 1 1 0 010 2zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Đã xảy ra lỗi
                </h3>
                <p className="text-red-200 mb-6 whitespace-pre-wrap">{`Không thể hoàn tất ${error.context}: ${error.message}`}</p>
                <button
                    onClick={onDismiss}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded-md transition-colors"
                >
                    Đã hiểu
                </button>
            </div>
        </div>
    </div>
);

const App: React.FC = () => {
  const [idea, setIdea] = useState<string>('');
  const [promptList, setPromptList] = useState<string>('');
  const [apiKey, setApiKey] = useState<string>('');
  
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  
  const [automationStatus, setAutomationStatus] = useState<AutomationStatus>('idle');
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);
  const [totalPrompts, setTotalPrompts] = useState(0);
  const [autoGenerationLogs, setAutoGenerationLogs] = useState<string[]>([]);
  const [currentProjectName, setCurrentProjectName] = useState<string>('');
  
  const [activeTab, setActiveTab] = useState<'idea' | 'script'>('idea');
  const [sceneCount, setSceneCount] = useState<number>(10);
  const [videoLanguage, setVideoLanguage] = useState<string>('Tiếng Anh');
  const [videoFormat, setVideoFormat] = useState<string>('Video Ngắn (Dưới 60s)');
  const [aspectRatio, setAspectRatio] = useState<string>('9:16 (Dọc)');
  const [numOutputs, setNumOutputs] = useState<number>(1);
  const [veoModel, setVeoModel] = useState<string>('Veo 3.1 - Fast');
  const [dialogueOption, setDialogueOption] = useState<string>('Mặc định (Nhạc & Hiệu ứng)');
  const [style, setStyle] = useState<string>('Animation');
  const [characterStyle, setCharacterStyle] = useState<string>('Mặc định (Điện ảnh)');
  const [isAutoDownloadEnabled, setIsAutoDownloadEnabled] = useState<boolean>(false);
  const [isTrendingMode, setIsTrendingMode] = useState<boolean>(false);
  const [promptWaitTime, setPromptWaitTime] = useState<number>(8);


  const [error, setError] = useState<ErrorDetails | null>(null);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const automationLoopRef = useRef<number | null>(null);
  const promptsToProcessRef = useRef<ScenePrompt[]>([]);
  const generationCancelledRef = useRef<boolean>(false);

  useEffect(() => {
    if (logContainerRef.current) {
        logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [autoGenerationLogs]);

  useEffect(() => {
    if (videoFormat.includes('Ngắn')) {
        setAspectRatio('9:16 (Dọc)');
    } else {
        setAspectRatio('16:9 (Ngang)');
    }
  }, [videoFormat]);

  useEffect(() => {
    return () => {
      if (automationLoopRef.current) {
        clearTimeout(automationLoopRef.current);
      }
    };
  }, []);
  
  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString('en-GB');
    setAutoGenerationLogs(prev => [...prev, `${timestamp} - ${message}`]);
  };

  const handleError = (error: unknown, context: string) => {
    console.error(`Error during ${context}:`, error);
    const errorMessage = error instanceof Error ? error.message : 'Lỗi không xác định.';
    setError({ context, message: errorMessage });
    addLog(`LỖI: ${errorMessage}`);
  };

  const handleCancelGeneration = () => {
    generationCancelledRef.current = true;
    addLog('Đã nhận yêu cầu dừng... Quá trình sẽ dừng sau bước hiện tại.');
  };

  const handleGenerateScript = async () => {
    if (activeTab !== 'idea' || !idea.trim() || !apiKey.trim()) {
      setError({ context: 'Phát triển Ý tưởng', message: 'Vui lòng chuyển qua tab "Sáng tạo Ý tưởng", nhập ý tưởng và Gemini API Key.' });
      return;
    }
    setIsGeneratingScript(true);
    generationCancelledRef.current = false;
    setError(null);
    setPromptList('');

    const projectName = `AutoVeo - ${new Date().toLocaleString('sv-SE')}`;
    setCurrentProjectName(projectName);
    setAutoGenerationLogs([`--- PHIÊN MỚI: ${projectName} ---`]);
    addLog('Bắt đầu phát triển ý tưởng...');

    const generationSettings = {
        idea,
        sceneCount,
        language: videoLanguage,
        videoFormat,
        aspectRatio,
        numOutputs,
        veoModel,
        dialogueOption,
        style,
        characterStyle,
        isTrendingMode
    };

    try {
        addLog('Giai đoạn 1/2: Bắt đầu xây dựng thế giới (Production Bible)...');
        addLog(`Chế độ Bắt Trend: ${isTrendingMode ? 'BẬT' : 'TẮT'}`);
        
        const bibleJsonString = await generateProductionBible(apiKey, generationSettings);

        if (generationCancelledRef.current) {
            addLog('Đã dừng bởi người dùng.');
            setIsGeneratingScript(false);
            return;
        }
        
        addLog('Giai đoạn 1/2: Đã nhận Production Bible, đang xử lý JSON...');
        
        const bible: ProductionBible = safeJsonParse(bibleJsonString);
        if (!bible || !bible.Character_Blueprints || !bible.Setting_Blueprints) {
            throw new Error("Không thể tạo Production Bible hợp lệ. Phản hồi của AI không đúng cấu trúc.");
        }
        addLog('Giai đoạn 1/2: Xây dựng thế giới thành công!');

        addLog('Giai đoạn 2/2: Bắt đầu viết kịch bản dựa trên thế giới đã tạo...');
        const scenesJsonString = await generateScenesFromBible(apiKey, bible, generationSettings);

        if (generationCancelledRef.current) {
            addLog('Đã dừng bởi người dùng.');
            setIsGeneratingScript(false);
            return;
        }

        addLog('Giai đoạn 2/2: Đã nhận danh sách cảnh, đang xử lý JSON...');

        const scenes: ScenePrompt[] = safeJsonParse(scenesJsonString);
        if (!Array.isArray(scenes) || scenes.length === 0) {
            throw new Error("AI không thể tạo danh sách cảnh hợp lệ từ Production Bible.");
        }
        addLog(`Giai đoạn 2/2: Viết kịch bản thành công! ${scenes.length} cảnh đã được tạo.`);
        
        const formattedPrompts = scenes.map(p => JSON.stringify(p, null, 2)).join('\n\n');
        setPromptList(formattedPrompts);
        
        addLog(`Hoàn tất! ${scenes.length} prompt có cấu trúc đã được tạo và sẵn sàng.`);

    } catch (err) {
        if (!generationCancelledRef.current) {
            handleError(err, 'Phát triển Ý tưởng');
        }
    } finally {
        setIsGeneratingScript(false);
    }
  };

  const stopAutomation = (message: string) => {
    if (automationLoopRef.current) clearTimeout(automationLoopRef.current);
    setAutomationStatus('idle');
    setCurrentPromptIndex(0);
    setTotalPrompts(0);
    promptsToProcessRef.current = [];
    addLog(message);
  };

  const runAutomationLoop = (index: number) => {
    const prompts = promptsToProcessRef.current;
    if (index >= prompts.length) {
      stopAutomation('Hoàn tất tất cả các prompt!');
      setAutomationStatus('finished'); // Override idle status from stopAutomation
      return;
    }

    setCurrentPromptIndex(index + 1);
    const currentPrompt = prompts[index];
    addLog(`Đang xử lý Cảnh ${index + 1}/${prompts.length}: "${currentPrompt.Scene_Title}"...`);
    addLog(`Đã gửi prompt. (Mô phỏng)`);
    
    // In the extension, this would be the actual automation and listening for results.
    // Here, we simulate it with timeouts.

    // Simulate hitting a rate limit every ~4 prompts
    const shouldPause = Math.random() < 0.25 && index > 0;

    if (shouldPause) {
        addLog('Phát hiện hàng chờ của Veo. Tạm dừng 30 giây... (Mô phỏng)');
        setAutomationStatus('paused');
        automationLoopRef.current = window.setTimeout(() => {
            addLog('Hàng chờ đã mở. Tiếp tục gửi prompt...');
            setAutomationStatus('running');
            runAutomationLoop(index); // Resume with the same index
        }, 30000); // Simulate 30s wait
    } else {
        // Simulate normal processing time
        automationLoopRef.current = window.setTimeout(() => {
            runAutomationLoop(index + 1);
        }, promptWaitTime * 1000); // Simulate wait
    }
  };

  const handleStartStopAutoGeneration = () => {
    if (automationStatus === 'running' || automationStatus === 'paused') {
      stopAutomation('Đã dừng bởi người dùng.');
      return;
    }
    
    let parsedPrompts;
    try {
        parsedPrompts = promptList.trim().split(/\n\s*\n/).map(p => safeJsonParse(p)).filter(p => p && p.Scene_ID);
    } catch (err) {
        handleError(err, "Phân tích cú pháp Prompt");
        return;
    }

    if (parsedPrompts.length === 0) {
      setError({ context: 'Bắt đầu Tự động hóa', message: 'Không tìm thấy prompt hợp lệ trong danh sách. Vui lòng kiểm tra định dạng JSON.' });
      return;
    }

    promptsToProcessRef.current = parsedPrompts;
    setTotalPrompts(parsedPrompts.length);
    setAutomationStatus('running');
    setCurrentPromptIndex(0);
    setError(null);
    setAutoGenerationLogs(prev => [...prev, `--- BẮT ĐẦU TỰ ĐỘNG HÓA CHO PHIÊN: ${currentProjectName} ---`]);
    addLog(`Sẽ tạo một dự án mới trên labs.google/fx/tools/flow.`);
    addLog(`Đã tìm thấy ${parsedPrompts.length} prompt. Bắt đầu vòng lặp...`);
    
    runAutomationLoop(0); // Start the loop
  };


  return (
    <div className="min-h-screen bg-[#0d1117] text-gray-100 font-sans flex flex-col lg:flex-row">
      {error && <ErrorDisplay error={error} onDismiss={() => setError(null)} />}
      
      <aside className="w-full lg:w-[420px] flex-shrink-0 bg-[#161b22] flex flex-col p-6">
            <div className="flex items-center gap-4 pb-6 mb-6 border-b border-gray-800 flex-shrink-0">
                <LogoIcon className="h-12 w-12 flex-shrink-0" />
                <div className="flex flex-col">
                    <h1 className="text-2xl font-extrabold bg-gradient-to-r from-purple-500 to-indigo-500 bg-clip-text text-transparent">Auto Veo Master</h1>
                    <p className="text-xs text-gray-300 max-w-xs">
                        Giải pháp kịch bản AI toàn diện, tự động phân tích và áp dụng các xu hướng viral mới nhất. Giúp bạn kiến tạo những video hấp dẫn được tối ưu hóa riêng cho YouTube, TikTok, Facebook Reels, và hơn thế nữa.
                    </p>
                </div>
            </div>
            
            <ControlPanel
                apiKey={apiKey}
                setApiKey={setApiKey}
                idea={idea}
                setIdea={setIdea}
                promptList={promptList}
                setPromptList={setPromptList}
                isGeneratingScript={isGeneratingScript}
                handleGenerateScript={handleGenerateScript}
                handleCancelGeneration={handleCancelGeneration}
                handleStartStopAutoGeneration={handleStartStopAutoGeneration}
                
                automationStatus={automationStatus}
                currentPromptIndex={currentPromptIndex}
                totalPrompts={totalPrompts}

                activeTab={activeTab}
                setActiveTab={setActiveTab}
                sceneCount={sceneCount}
                setSceneCount={setSceneCount}
                videoLanguage={videoLanguage}
                setVideoLanguage={setVideoLanguage}
                videoFormat={videoFormat}
                setVideoFormat={setVideoFormat}
                aspectRatio={aspectRatio}
                setAspectRatio={setAspectRatio}
                numOutputs={numOutputs}
                setNumOutputs={setNumOutputs}
                veoModel={veoModel}
                setVeoModel={setVeoModel}
                dialogueOption={dialogueOption}
                setDialogueOption={setDialogueOption}
                style={style}
                setStyle={setStyle}
                characterStyle={characterStyle}
                setCharacterStyle={setCharacterStyle}
                isAutoDownloadEnabled={isAutoDownloadEnabled}
                setIsAutoDownloadEnabled={setIsAutoDownloadEnabled}
                isTrendingMode={isTrendingMode}
                setIsTrendingMode={setIsTrendingMode}
                promptWaitTime={promptWaitTime}
                setPromptWaitTime={setPromptWaitTime}
            />
      </aside>

      <main className="flex-grow p-6 flex flex-col h-[50vh] lg:h-screen bg-[#0d1117] overflow-y-auto no-scrollbar">
          <div className="flex-shrink-0">
            <h3 className="text-lg font-semibold text-gray-200 mb-4">Nhật ký Chi tiết</h3>
            <div ref={logContainerRef} className="bg-[#011413] border border-cyan-400/80 rounded-lg p-4 h-96 overflow-y-auto font-mono text-sm text-gray-400 space-y-2">
                {autoGenerationLogs.length === 0 ? (
                    <p className="text-gray-500">Sẵn sàng bắt đầu phiên mới.</p>
                ) : (
                    autoGenerationLogs.map((log, index) => {
                        let colorClass = 'text-gray-300';
                        if (log.includes('LỖI')) colorClass = 'text-red-400 font-semibold';
                        else if (log.includes('thành công') || log.includes('Hoàn tất!')) colorClass = 'text-green-400 font-semibold';
                        else if (log.includes('Bắt đầu')) colorClass = 'text-blue-400';
                        else if (log.includes('Tạm dừng')) colorClass = 'text-yellow-400 font-semibold';
                        else if (log.includes('Đang xử lý')) colorClass = 'text-cyan-400';
                        else if (log.includes('BẬT')) colorClass = 'text-yellow-300 font-semibold';
                        else if (log.includes('dừng')) colorClass = 'text-yellow-400';
                        
                        const [timestamp, ...messageParts] = log.split(' - ');
                        const message = messageParts.join(' - ');

                        return (
                          <div key={index} className={`whitespace-pre-wrap ${colorClass}`}>
                            <span className="text-gray-500 mr-2">{timestamp} -</span>
                            <span>{message}</span>
                          </div>
                        );
                    })
                )}
            </div>
          </div>
      </main>
    </div>
  );
};

export default App;
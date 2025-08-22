import React, { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const SEODashboard = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractedData, setExtractedData] = useState(null);
  const [apiLogs, setApiLogs] = useState([]);
  const [createdObjects, setCreatedObjects] = useState([]);
  const [showRawData, setShowRawData] = useState(false);
  const [rawApiData, setRawApiData] = useState(null);
  
  // Form inputs - declared outside event loops
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [targetKeywords, setTargetKeywords] = useState('');
  const [competitorUrls, setCompetitorUrls] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [extractionPrompt, setExtractionPrompt] = useState('Analyze this SEO data and extract key insights including search volumes, competitor analysis, and trending keywords.');
  
  const fileInputRef = useRef(null);
  const dragRef = useRef(null);

  const API_BASE = 'https://builder.empromptu.ai/api_tools';
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer bcce25890fe0bdacf638c7bf13f8ba4c',
    'X-Generated-App-ID': 'ce414f3d-d589-474d-a430-46467f0e9edc',
    'X-Usage-Key': '78eaa3a8f65dd9d1bac165e99c4e5313'
  };

  const logApiCall = (endpoint, payload, response) => {
    const logEntry = {
      timestamp: new Date().toISOString(),
      endpoint,
      payload,
      response,
      id: Date.now()
    };
    setApiLogs(prev => [logEntry, ...prev.slice(0, 9)]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    dragRef.current?.classList.add('dragover');
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    dragRef.current?.classList.remove('dragover');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    dragRef.current?.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      setUploadedFile(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files.length > 0) {
      setUploadedFile(e.target.files[0]);
    }
  };

  const processFileUpload = async () => {
    if (!uploadedFile) return;
    
    setLoading(true);
    setCurrentStep(2);
    setUploadProgress(0);
    
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const fileContent = e.target.result;
        setUploadProgress(50);
        
        const objectName = `seo_data_${Date.now()}`;
        const payload = {
          created_object_name: objectName,
          data_type: 'strings',
          input_data: [fileContent]
        };
        
        const response = await fetch(`${API_BASE}/input_data`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        logApiCall('/input_data', payload, result);
        setCreatedObjects(prev => [...prev, objectName]);
        setUploadProgress(100);
        
        setTimeout(() => {
          setCurrentStep(3);
          setLoading(false);
          processExtraction(objectName);
        }, 1000);
      };
      
      reader.readAsText(uploadedFile);
    } catch (error) {
      console.error('Upload error:', error);
      setLoading(false);
    }
  };

  const processExtraction = async (dataObjectName) => {
    try {
      const extractionObjectName = `extracted_seo_${Date.now()}`;
      const payload = {
        created_object_names: [extractionObjectName],
        prompt_string: extractionPrompt,
        inputs: [{
          input_object_name: dataObjectName,
          mode: 'combine_events'
        }]
      };
      
      const response = await fetch(`${API_BASE}/apply_prompt`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      const result = await response.json();
      logApiCall('/apply_prompt', payload, result);
      setCreatedObjects(prev => [...prev, extractionObjectName]);
      
      // Get the processed data
      const dataPayload = {
        object_name: extractionObjectName,
        return_type: 'json'
      };
      
      const dataResponse = await fetch(`${API_BASE}/return_data`, {
        method: 'POST',
        headers,
        body: JSON.stringify(dataPayload)
      });
      
      const dataResult = await dataResponse.json();
      logApiCall('/return_data', dataPayload, dataResult);
      setRawApiData(dataResult);
      
      // Parse and structure the data
      if (dataResult.value) {
        try {
          const parsedData = Array.isArray(dataResult.value) ? dataResult.value : [dataResult.value];
          setExtractedData(parsedData);
        } catch (parseError) {
          setExtractedData([{ content: dataResult.value, type: 'text' }]);
        }
      }
      
    } catch (error) {
      console.error('Extraction error:', error);
    }
  };

  const runWeeklyResearch = async () => {
    if (!websiteUrl || !targetKeywords) return;
    
    setLoading(true);
    try {
      const researchObjectName = `weekly_research_${Date.now()}`;
      const payload = {
        created_object_name: researchObjectName,
        goal: `Research SEO data for website ${websiteUrl} with target keywords: ${targetKeywords}. Analyze competitor URLs: ${competitorUrls}. Find search volumes, trending topics, and competitor gaps.`
      };
      
      const response = await fetch(`${API_BASE}/rapid_research`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      const result = await response.json();
      logApiCall('/rapid_research', payload, result);
      setCreatedObjects(prev => [...prev, researchObjectName]);
      
      // Wait for research to complete then get results
      setTimeout(async () => {
        const dataPayload = {
          object_name: researchObjectName,
          return_type: 'pretty_text'
        };
        
        const dataResponse = await fetch(`${API_BASE}/return_data`, {
          method: 'POST',
          headers,
          body: JSON.stringify(dataPayload)
        });
        
        const dataResult = await dataResponse.json();
        logApiCall('/return_data', dataPayload, dataResult);
        setRawApiData(dataResult);
        
        if (dataResult.value) {
          setExtractedData([{ content: dataResult.value, type: 'research' }]);
          setCurrentStep(3);
        }
        setLoading(false);
      }, 30000);
      
    } catch (error) {
      console.error('Research error:', error);
      setLoading(false);
    }
  };

  const deleteAllObjects = async () => {
    for (const objectName of createdObjects) {
      try {
        await fetch(`${API_BASE}/objects/${objectName}`, {
          method: 'DELETE',
          headers
        });
        logApiCall(`DELETE /objects/${objectName}`, {}, { deleted: true });
      } catch (error) {
        console.error(`Error deleting ${objectName}:`, error);
      }
    }
    setCreatedObjects([]);
    setExtractedData(null);
    setRawApiData(null);
  };

  const downloadCSV = () => {
    if (!extractedData) return;
    
    const csvContent = extractedData.map(item => {
      if (typeof item === 'object') {
        return Object.values(item).join(',');
      }
      return item.toString().replace(/,/g, ';');
    }).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seo_data.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const renderStep1 = () => (
    <div className="max-w-4xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* File Upload Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
            Upload SEO Data
          </h2>
          <div
            ref={dragRef}
            className="upload-zone"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            aria-label="File upload area"
          >
            <div className="text-primary-600 dark:text-primary-400 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-gray-600 dark:text-gray-300 mb-2">
              Drag and drop your SEO data file here
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              or
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2 rounded-lg transition-colors"
              aria-label="Choose file to upload"
            >
              Choose File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              className="hidden"
              accept=".csv,.txt,.json"
            />
          </div>
          {uploadedFile && (
            <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <p className="text-sm text-green-700 dark:text-green-300">
                Selected: {uploadedFile.name}
              </p>
            </div>
          )}
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Extraction Instructions
            </label>
            <textarea
              value={extractionPrompt}
              onChange={(e) => setExtractionPrompt(e.target.value)}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              rows={3}
              placeholder="Enter instructions for data extraction..."
              aria-describedby="prompt-help"
            />
            <p id="prompt-help" className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {extractionPrompt.length}/500 characters
            </p>
          </div>
          <button
            onClick={processFileUpload}
            disabled={!uploadedFile}
            className="w-full mt-4 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white py-3 rounded-lg transition-colors"
            aria-label="Process uploaded file"
          >
            Process File
          </button>
        </div>

        {/* Manual Research Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
            Manual SEO Research
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Website URL
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="https://yourwebsite.com"
                aria-label="Website URL"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Target Keywords
              </label>
              <input
                type="text"
                value={targetKeywords}
                onChange={(e) => setTargetKeywords(e.target.value)}
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="SEO, digital marketing, content strategy"
                aria-label="Target keywords"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Competitor URLs
              </label>
              <input
                type="text"
                value={competitorUrls}
                onChange={(e) => setCompetitorUrls(e.target.value)}
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="competitor1.com, competitor2.com"
                aria-label="Competitor URLs"
              />
            </div>
            <button
              onClick={runWeeklyResearch}
              disabled={!websiteUrl || !targetKeywords || loading}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-3 rounded-lg transition-colors"
              aria-label="Start SEO research"
            >
              {loading ? 'Researching...' : 'Start Research'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="max-w-2xl mx-auto text-center">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-6"></div>
        <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-4">
          Processing Your Data
        </h2>
        <p className="text-gray-600 dark:text-gray-300 mb-6">
          Extracting SEO insights and analyzing your data...
        </p>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-6">
          <div 
            className="bg-primary-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${uploadProgress}%` }}
            role="progressbar"
            aria-valuenow={uploadProgress}
            aria-valuemin={0}
            aria-valuemax={100}
          ></div>
        </div>
        <button
          onClick={() => {
            setCurrentStep(1);
            setLoading(false);
          }}
          className="text-red-600 hover:text-red-700 transition-colors"
          aria-label="Cancel processing"
        >
          Cancel
        </button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">
              SEO Analysis Results
            </h2>
            <div className="flex gap-2">
              <button
                onClick={downloadCSV}
                className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg transition-colors"
                aria-label="Download results as CSV"
              >
                Download CSV
              </button>
              <button
                onClick={() => setCurrentStep(1)}
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition-colors"
                aria-label="Start new analysis"
              >
                New Analysis
              </button>
            </div>
          </div>
        </div>
        
        <div className="p-6">
          {extractedData && (
            <div className="overflow-x-auto">
              <table className="table table-striped table-hover w-full">
                <thead className="table-dark">
                  <tr>
                    <th scope="col" className="sortable cursor-pointer">Type</th>
                    <th scope="col" className="sortable cursor-pointer">Content</th>
                    <th scope="col" className="sortable cursor-pointer">Insights</th>
                  </tr>
                </thead>
                <tbody>
                  {extractedData.map((item, index) => (
                    <tr key={index}>
                      <td className="font-medium">
                        {item.type || 'Analysis'}
                      </td>
                      <td>
                        <div className="max-w-md">
                          {typeof item === 'object' ? 
                            JSON.stringify(item, null, 2).substring(0, 200) + '...' :
                            item.toString().substring(0, 200) + '...'
                          }
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-primary">
                          SEO Data
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen transition-colors ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center mr-3">
                <span className="text-white font-bold text-sm">SEO</span>
              </div>
              <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
                SEO Research Dashboard
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                aria-label="Toggle dark mode"
              >
                {darkMode ? 'âï¸' : 'ð'}
              </button>
              
              {/* Control Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowRawData(!showRawData)}
                  className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm transition-colors"
                  aria-label="Show raw API data"
                >
                  Raw Data
                </button>
                <button
                  onClick={deleteAllObjects}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm transition-colors"
                  aria-label="Delete all created objects"
                >
                  Delete Objects
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-4">
            <div className="flex items-center space-x-4">
              {[1, 2, 3].map((step) => (
                <div key={step} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= step 
                      ? 'bg-primary-600 text-white' 
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                  }`}>
                    {step}
                  </div>
                  {step < 3 && (
                    <div className={`w-16 h-1 mx-2 ${
                      currentStep > step 
                        ? 'bg-primary-600' 
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}></div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentStep === 1 && renderStep1()}
        {currentStep === 2 && renderStep2()}
        {currentStep === 3 && renderStep3()}
      </main>

      {/* API Logs Sidebar */}
      <div className={`fixed right-0 top-0 h-full w-80 bg-white dark:bg-gray-800 shadow-lg transform transition-transform ${showRawData ? 'translate-x-0' : 'translate-x-full'} z-50`}>
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-gray-800 dark:text-white">API Logs</h3>
            <button
              onClick={() => setShowRawData(false)}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              aria-label="Close API logs"
            >
              â
            </button>
          </div>
        </div>
        <div className="p-4 overflow-y-auto h-full">
          {apiLogs.map((log) => (
            <div key={log.id} className="mb-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg text-xs">
              <div className="font-medium text-primary-600 dark:text-primary-400 mb-1">
                {log.endpoint}
              </div>
              <div className="text-gray-600 dark:text-gray-300 mb-2">
                {log.timestamp}
              </div>
              <details className="cursor-pointer">
                <summary className="text-gray-700 dark:text-gray-200 font-medium">
                  Request/Response
                </summary>
                <pre className="mt-2 text-gray-600 dark:text-gray-300 whitespace-pre-wrap break-all">
                  {JSON.stringify({ payload: log.payload, response: log.response }, null, 2)}
                </pre>
              </details>
            </div>
          ))}
        </div>
      </div>

      {/* Created Objects Info */}
      {createdObjects.length > 0 && (
        <div className="fixed bottom-4 left-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 max-w-sm">
          <div className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-1">
            Created Objects: {createdObjects.length}
          </div>
          <div className="text-xs text-blue-600 dark:text-blue-300">
            {createdObjects.slice(-3).join(', ')}
            {createdObjects.length > 3 && '...'}
          </div>
        </div>
      )}
    </div>
  );
};

export default SEODashboard;

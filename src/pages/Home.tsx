import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import {
  Search,
  Send,
  Upload,
  FileText,
  ChevronRight,
  Loader2,
  MessageSquare,
  BookOpen,
  AlertCircle,
  CheckCircle,
  File,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { callAIAgent, uploadFiles, type NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent and RAG configuration
const AGENT_ID = '6964beaac57d451439d563e2'
const RAG_ID = '6964be98ee18986913061452'

// TypeScript interfaces from ACTUAL test response
interface KnowledgeSearchResult {
  answer: string
  sources: any[]
  confidence: number
  found_in_knowledge_base: boolean
  related_topics: any[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  result?: KnowledgeSearchResult
  timestamp: Date
}

interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  timestamp: Date
}

interface UploadedDocument {
  id: string
  name: string
  size: number
  uploadDate: Date
  asset_id: string
}

// Sidebar component
function Sidebar({
  conversations,
  currentConvId,
  uploadedDocs,
  onNewChat,
  onSelectConversation,
  onUploadFile,
  onDeleteDoc,
  uploading,
  uploadProgress,
}: {
  conversations: Conversation[]
  currentConvId: string | null
  uploadedDocs: UploadedDocument[]
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onUploadFile: (file: File) => void
  onDeleteDoc: (id: string) => void
  uploading: boolean
  uploadProgress: number
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="w-60 border-r border-gray-200 bg-white flex flex-col h-screen">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="h-6 w-6 text-indigo-600" />
          <h1 className="text-lg font-bold text-gray-900">Knowledge Search</h1>
        </div>
        <Button onClick={onNewChat} className="w-full bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" />
          New Chat
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {/* Conversation History */}
        <div className="p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Recent Chats</h3>
          <div className="space-y-1">
            {conversations.length === 0 ? (
              <p className="text-sm text-gray-400 py-2">No conversations yet</p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => onSelectConversation(conv.id)}
                  className={cn(
                    'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
                    currentConvId === conv.id
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{conv.title}</span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {conv.timestamp.toLocaleDateString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <Separator className="my-2" />

        {/* Document Management */}
        <div className="p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
            Documents ({uploadedDocs.length})
          </h3>

          {/* Upload Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors mb-3"
          >
            <Upload className="h-6 w-6 mx-auto mb-2 text-gray-400" />
            <p className="text-xs text-gray-600">Click to upload PDF</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onUploadFile(file)
              }}
            />
          </div>

          {/* Upload Progress */}
          {uploading && (
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-600">Uploading...</span>
                <span className="text-xs text-gray-600">{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="h-1" />
            </div>
          )}

          {/* Uploaded Documents List */}
          <div className="space-y-2">
            {uploadedDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 hover:bg-gray-100 group"
              >
                <FileText className="h-4 w-4 text-gray-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-700 truncate">{doc.name}</p>
                  <p className="text-xs text-gray-400">
                    {(doc.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <button
                  onClick={() => onDeleteDoc(doc.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="h-3 w-3 text-gray-400 hover:text-red-600" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

// Chat message bubble
function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex gap-3 mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-2xl', isUser ? 'order-2' : 'order-1')}>
        {/* Message bubble */}
        <div
          className={cn(
            'rounded-lg px-4 py-3',
            isUser
              ? 'bg-indigo-600 text-white'
              : 'bg-white border border-gray-200 text-gray-900'
          )}
        >
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        </div>

        {/* Agent response details */}
        {!isUser && message.result && (
          <div className="mt-2 space-y-2">
            {/* Confidence badge */}
            {message.result.found_in_knowledge_base && (
              <div className="flex items-center gap-2">
                <Badge
                  variant={message.result.confidence >= 0.7 ? 'default' : 'secondary'}
                  className={cn(
                    'text-xs',
                    message.result.confidence >= 0.7
                      ? 'bg-green-100 text-green-700'
                      : 'bg-yellow-100 text-yellow-700'
                  )}
                >
                  {message.result.found_in_knowledge_base ? (
                    <>
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Confidence: {(message.result.confidence * 100).toFixed(0)}%
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Not found in knowledge base
                    </>
                  )}
                </Badge>
              </div>
            )}

            {/* Sources */}
            {message.result.sources && message.result.sources.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <h4 className="text-xs font-semibold text-gray-700 mb-2">Sources:</h4>
                <div className="space-y-1">
                  {message.result.sources.map((source: any, idx: number) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-gray-600">
                      <Badge variant="outline" className="text-xs">
                        {idx + 1}
                      </Badge>
                      <span className="flex-1">{JSON.stringify(source)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Related Topics */}
            {message.result.related_topics && message.result.related_topics.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 mb-1">Related Topics:</h4>
                <div className="flex flex-wrap gap-1">
                  {message.result.related_topics.map((topic: any, idx: number) => (
                    <Badge key={idx} variant="secondary" className="text-xs">
                      {typeof topic === 'string' ? topic : JSON.stringify(topic)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Timestamp */}
        <p className="text-xs text-gray-400 mt-1 px-2">
          {message.timestamp.toLocaleTimeString()}
        </p>
      </div>
    </div>
  )
}

// Empty state
function EmptyState({ onSuggestedQuery }: { onSuggestedQuery: (query: string) => void }) {
  const suggestedQueries = [
    'What are the main topics covered in the documents?',
    'Summarize the key findings',
    'What are the important recommendations?',
    'Explain the methodology used',
  ]

  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center max-w-md">
        <BookOpen className="h-16 w-16 text-indigo-200 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome to Knowledge Search</h2>
        <p className="text-gray-600 mb-6">
          Upload PDF documents and ask questions to get answers with source citations.
        </p>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-700">Try asking:</p>
          {suggestedQueries.map((query, idx) => (
            <button
              key={idx}
              onClick={() => onSuggestedQuery(query)}
              className="w-full text-left px-4 py-2 rounded-lg border border-gray-200 hover:border-indigo-400 hover:bg-indigo-50 transition-colors text-sm text-gray-700"
            >
              <ChevronRight className="h-4 w-4 inline mr-2 text-indigo-600" />
              {query}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// Main component
export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConvId, setCurrentConvId] = useState<string | null>(null)
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocument[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  const currentConversation = conversations.find((c) => c.id === currentConvId)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [currentConversation?.messages])

  const handleNewChat = () => {
    const newConv: Conversation = {
      id: `conv-${Date.now()}`,
      title: 'New conversation',
      messages: [],
      timestamp: new Date(),
    }
    setConversations((prev) => [newConv, ...prev])
    setCurrentConvId(newConv.id)
  }

  const handleSelectConversation = (id: string) => {
    setCurrentConvId(id)
  }

  const handleUploadFile = async (file: File) => {
    setUploading(true)
    setUploadProgress(0)

    // Simulate progress
    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => Math.min(prev + 10, 90))
    }, 200)

    try {
      const result = await uploadFiles(file)

      if (result.success && result.asset_ids.length > 0) {
        const newDoc: UploadedDocument = {
          id: result.asset_ids[0],
          name: file.name,
          size: file.size,
          uploadDate: new Date(),
          asset_id: result.asset_ids[0],
        }
        setUploadedDocs((prev) => [...prev, newDoc])
        setUploadProgress(100)
      }
    } catch (error) {
      console.error('Upload failed:', error)
    } finally {
      clearInterval(progressInterval)
      setTimeout(() => {
        setUploading(false)
        setUploadProgress(0)
      }, 500)
    }
  }

  const handleDeleteDoc = (id: string) => {
    setUploadedDocs((prev) => prev.filter((doc) => doc.id !== id))
  }

  const handleSendMessage = async (message?: string) => {
    const query = message || input
    if (!query.trim() || loading) return

    // Create or use current conversation
    let convId = currentConvId
    if (!convId) {
      const newConv: Conversation = {
        id: `conv-${Date.now()}`,
        title: query.slice(0, 50) + (query.length > 50 ? '...' : ''),
        messages: [],
        timestamp: new Date(),
      }
      setConversations((prev) => [newConv, ...prev])
      convId = newConv.id
      setCurrentConvId(convId)
    } else {
      // Update conversation title if it's the first message
      const conv = conversations.find((c) => c.id === convId)
      if (conv && conv.messages.length === 0) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, title: query.slice(0, 50) + (query.length > 50 ? '...' : '') }
              : c
          )
        )
      }
    }

    // Add user message
    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date(),
    }

    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, messages: [...c.messages, userMessage] } : c))
    )

    setInput('')
    setLoading(true)

    try {
      // Call AI agent
      const result = await callAIAgent(query, AGENT_ID)

      // Create agent message
      const agentMessage: ChatMessage = {
        id: `msg-${Date.now()}-agent`,
        role: 'agent',
        content: result.response.result?.answer || result.response.message || 'No response',
        result: result.response.result as KnowledgeSearchResult,
        timestamp: new Date(),
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId ? { ...c, messages: [...c.messages, agentMessage] } : c
        )
      )
    } catch (error) {
      console.error('Error calling agent:', error)

      // Add error message
      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}-error`,
        role: 'agent',
        content: 'Sorry, I encountered an error processing your request.',
        timestamp: new Date(),
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId ? { ...c, messages: [...c.messages, errorMessage] } : c
        )
      )
    } finally {
      setLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        currentConvId={currentConvId}
        uploadedDocs={uploadedDocs}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onUploadFile={handleUploadFile}
        onDeleteDoc={handleDeleteDoc}
        uploading={uploading}
        uploadProgress={uploadProgress}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat messages */}
        <ScrollArea ref={scrollAreaRef} className="flex-1 p-6">
          {!currentConversation || currentConversation.messages.length === 0 ? (
            <EmptyState onSuggestedQuery={(query) => handleSendMessage(query)} />
          ) : (
            <div className="max-w-4xl mx-auto">
              {currentConversation.messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}

              {/* Loading indicator */}
              {loading && (
                <div className="flex gap-3 mb-4">
                  <div className="max-w-2xl">
                    <div className="bg-white border border-gray-200 rounded-lg px-4 py-3">
                      <div className="flex items-center gap-2 text-gray-600">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">Searching knowledge base...</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Input bar */}
        <div className="border-t border-gray-200 bg-white p-4">
          <div className="max-w-4xl mx-auto">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask anything about your documents..."
                  disabled={loading}
                  className="pl-10 h-12 text-base border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                />
              </div>
              <Button
                onClick={() => handleSendMessage()}
                disabled={loading || !input.trim()}
                size="lg"
                className="h-12 px-6 bg-indigo-600 hover:bg-indigo-700"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Send className="h-5 w-5 mr-2" />
                    Search
                  </>
                )}
              </Button>
            </div>

            {/* Helper text */}
            <p className="text-xs text-gray-500 mt-2 text-center">
              Powered by AI with source citations and confidence scoring
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react';
import PropTypes from 'prop-types';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';
import Alert from 'react-bootstrap/Alert';

export function AddItemForm({ onNewItem }) {
    const [newItem, setNewItem] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [isAIMode, setIsAIMode] = useState(false);
    const [apiKey, setApiKey] = useState('');

    // Function to call Gemini API and split prompt into tasks
    const splitPromptWithGemini = async (prompt) => {
        if (!apiKey) {
            throw new Error('Please enter your Gemini API key to use AI task breakdown.');
        }

        const geminiPrompt = `
Please break down the following request into specific, actionable tasks.
Atleast break it down into 2 tasks if possible, if you break it down into many more simple tasks please do it. 
Return only a JSON array of strings, where each string is a clear, concise task.
Do not include any explanations, just the JSON array.

Request: "${prompt}"

Example format: ["Task 1", "Task 2", "Task 3"]
        `;

        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: geminiPrompt
                        }]
                    }]
                })
            });

            if (!response.ok) {
                throw new Error(`Gemini API error: ${response.status}`);
            }

            const data = await response.json();
            const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (!generatedText) {
                throw new Error('No response from Gemini API');
            }

            // Extract JSON array from the response
            const jsonMatch = generatedText.match(/\[.*\]/s);
            if (!jsonMatch) {
                throw new Error('Could not extract task list from AI response');
            }

            const tasks = JSON.parse(jsonMatch[0]);
            
            if (!Array.isArray(tasks) || tasks.length === 0) {
                throw new Error('Invalid task format received from AI');
            }

            return tasks;
        } catch (error) {
            console.error('Gemini API Error:', error);
            throw error;
        }
    };

    // Function to add multiple items to the list
    const addMultipleItems = async (tasks) => {
        const addPromises = tasks.map(async (taskName) => {
            const options = {
                method: 'POST',
                body: JSON.stringify({ name: taskName.trim() }),
                headers: { 'Content-Type': 'application/json' },
            };

            const response = await fetch('/api/items', options);
            if (!response.ok) {
                throw new Error(`Failed to add task: ${taskName}`);
            }
            return response.json();
        });

        try {
            const addedItems = await Promise.all(addPromises);
            addedItems.forEach(item => onNewItem(item));
            return addedItems;
        } catch (error) {
            console.error('Error adding items:', error);
            throw error;
        }
    };

    const submitNewItem = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setError('');

        try {
            if (isAIMode) {
                // Use Gemini API to split the prompt into tasks
                const tasks = await splitPromptWithGemini(newItem);
                await addMultipleItems(tasks);
            } else {
                // Original single item functionality
                const options = {
                    method: 'POST',
                    body: JSON.stringify({ name: newItem }),
                    headers: { 'Content-Type': 'application/json' },
                };

                const response = await fetch('/api/items', options);
                if (!response.ok) {
                    throw new Error('Failed to add item');
                }
                
                const item = await response.json();
                onNewItem(item);
            }

            setNewItem('');
        } catch (error) {
            setError(error.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                    {error}
                </Alert>
            )}
            
            <Form onSubmit={submitNewItem}>
                <div className="mb-2">
                    <Form.Check
                        type="switch"
                        id="ai-mode-switch"
                        label="🤖 AI Task Breakdown Mode"
                        checked={isAIMode}
                        onChange={(e) => setIsAIMode(e.target.checked)}
                    />
                </div>
                
                {isAIMode && (
                    <InputGroup className="mb-3">
                        <Form.Control
                            type="text"
                            placeholder="Enter your Gemini API Key"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            aria-label="Gemini API Key"
                        />
                    </InputGroup>
                )}
                
                <InputGroup className="mb-3">
                    <Form.Control
                        value={newItem}
                        onChange={(e) => setNewItem(e.target.value)}
                        type="text"
                        placeholder={isAIMode ? "Describe your project or goal, and AI will break it into tasks..." : "New Item"}
                        aria-label={isAIMode ? "Project description" : "New item"}
                        as={isAIMode ? "textarea" : "input"}
                        rows={isAIMode ? 3 : undefined}
                    />
                    <Button
                        type="submit"
                        variant={isAIMode ? "primary" : "success"}
                        disabled={!newItem.length || submitting || (isAIMode && !apiKey)}
                        className={submitting ? 'disabled' : ''}
                    >
                        {submitting ? (isAIMode ? 'Creating Tasks...' : 'Adding...') : (isAIMode ? 'Generate Tasks' : 'Add Item')}
                    </Button>
                </InputGroup>
            </Form>
            
            {isAIMode && (
                <div>
                    <small className="text-muted d-block mb-2">
                        Get your free API key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>
                    </small>
                    <small className="text-muted">
                        Tip: Describe your project or goal in detail, and AI will automatically break it down into actionable tasks for your list.
                    </small>
                </div>
            )}
        </div>
    );
}

AddItemForm.propTypes = {
    onNewItem: PropTypes.func,
};
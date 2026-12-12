/**
 * ============================================================
 * SmartLearn LMS - QuizQuestion Component
 * ============================================================
 * 
 * Renders an individual question within a quiz or exam.
 * Supports MCQ, True/False, and Short Answer question types.
 * 
 * @component
 */

import React from 'react';

const QuizQuestion = ({
  question,
  index,
  selectedAnswer,
  onSelectOption,
  onTextChange,
  showResult = false,
  submittedOption = null,
  submittedText = '',
}) => {
  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-6 transition">
      {/* Question Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <h4 className="text-base font-semibold text-gray-800 flex items-start gap-3">
          <span className="flex-shrink-0 w-7 h-7 bg-blue-100 text-blue-700 text-xs font-bold rounded-full flex items-center justify-center">
            {index + 1}
          </span>
          <span>{question.questionText}</span>
        </h4>
        <span className="flex-shrink-0 px-2.5 py-1 text-xs font-semibold rounded-lg bg-gray-100 text-gray-600">
          {question.marks || 5} marks
        </span>
      </div>

      {/* MCQ Question Type */}
      {question.type === 'mcq' && question.options && (
        <div className="space-y-3 mt-4 ml-10">
          {question.options.map((option, optIdx) => {
            const isSelected = selectedAnswer?.selectedOption === optIdx;
            let optionStyles = 'border-gray-200 hover:border-blue-400 bg-white';

            if (showResult) {
              if (option.isCorrect) {
                optionStyles = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
              } else if (submittedOption === optIdx && !option.isCorrect) {
                optionStyles = 'border-rose-400 bg-rose-50 text-rose-900';
              }
            } else if (isSelected) {
              optionStyles = 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20';
            }

            return (
              <label
                key={option._id || optIdx}
                className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${optionStyles}`}
              >
                <input
                  type="radio"
                  name={`question_${question._id || index}`}
                  value={optIdx}
                  checked={isSelected}
                  disabled={showResult}
                  onChange={() => onSelectOption && onSelectOption(question._id, optIdx)}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">{option.text}</span>
              </label>
            );
          })}
        </div>
      )}

      {/* True/False Question Type */}
      {question.type === 'truefalse' && (
        <div className="flex gap-4 mt-4 ml-10">
          {['true', 'false'].map((val) => {
            const isSelected = selectedAnswer?.textAnswer === val;
            let btnStyle = 'border-gray-200 hover:border-blue-400 bg-white text-gray-700';

            if (showResult) {
              const correct = (question.correctAnswer || '').toLowerCase().trim();
              if (correct === val) {
                btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-800 font-semibold';
              } else if (submittedText === val && correct !== val) {
                btnStyle = 'border-rose-400 bg-rose-50 text-rose-800';
              }
            } else if (isSelected) {
              btnStyle = 'border-blue-600 bg-blue-50 text-blue-700 font-semibold ring-2 ring-blue-500/20';
            }

            return (
              <button
                key={val}
                type="button"
                disabled={showResult}
                onClick={() => onTextChange && onTextChange(question._id, val)}
                className={`px-6 py-2.5 rounded-xl border text-sm capitalize transition ${btnStyle}`}
              >
                {val}
              </button>
            );
          })}
        </div>
      )}

      {/* Short Answer / Essay Type */}
      {(question.type === 'shortanswer' || question.type === 'essay') && (
        <div className="mt-4 ml-10">
          <textarea
            rows={question.type === 'essay' ? 4 : 2}
            disabled={showResult}
            value={selectedAnswer?.textAnswer || submittedText || ''}
            onChange={(e) => onTextChange && onTextChange(question._id, e.target.value)}
            placeholder="Type your answer here..."
            className="w-full p-3.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm outline-none transition"
          />
        </div>
      )}

      {/* Explanation when review mode is active */}
      {showResult && question.explanation && (
        <div className="mt-4 ml-10 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs">
          <span className="font-semibold">Explanation: </span>
          {question.explanation}
        </div>
      )}
    </div>
  );
};

export default QuizQuestion;

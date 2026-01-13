from flask import Flask, request, jsonify, render_template
from document_processor import DocumentProcessor
import os
import logging
from werkzeug.utils import secure_filename

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
processor = DocumentProcessor()

UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def ensure_upload_folder():
    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)


@app.route('/')
def index():
    return render_template('index.html')  # Must be inside a folder named "templates"


@app.route('/analyze', methods=['POST'])
def analyze_documents():
    try:
        ensure_upload_folder()

        if 'resumes' not in request.files or 'requirements' not in request.files:
            return jsonify({'error': 'Please upload resumes and a job description'}), 400

        resume_files = request.files.getlist('resumes')
        requirements_file = request.files['requirements']

        if not requirements_file.filename or not allowed_file(requirements_file.filename):
            return jsonify({'error': 'Invalid job description file'}), 400

        # Save job description temporarily
        requirements_filename = secure_filename(requirements_file.filename)
        requirements_path = os.path.join(app.config['UPLOAD_FOLDER'], f"temp_req_{requirements_filename}")
        requirements_file.save(requirements_path)

        # Extract job description text
        if requirements_path.lower().endswith('.pdf'):
            requirements_text = processor.read_pdf(requirements_path)
        else:
            requirements_text = processor.read_docx(requirements_path)

        results_list = []

        for resume_file in resume_files:
            if not resume_file.filename or not allowed_file(resume_file.filename):
                continue

            resume_filename = secure_filename(resume_file.filename)
            resume_path = os.path.join(app.config['UPLOAD_FOLDER'], f"temp_res_{resume_filename}")
            resume_file.save(resume_path)

            if resume_path.lower().endswith('.pdf'):
                resume_text = processor.read_pdf(resume_path)
            else:
                resume_text = processor.read_docx(resume_path)

            match_data = processor.calculate_match(resume_text, requirements_text)
            match_data['resume_filename'] = resume_filename
            results_list.append(match_data)

            os.remove(resume_path)

        os.remove(requirements_path)

        # Sort by match score
        results_list.sort(key=lambda x: x['overall_match'], reverse=True)
        best_candidate = results_list[0] if results_list else None

        return jsonify({
            'results': results_list,
            'best_candidate': best_candidate
        })

    except Exception as e:
        logger.error(f"Error in analyze_documents: {str(e)}")
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    ensure_upload_folder()
    from waitress import serve
    serve(app, host='localhost', port=8000)

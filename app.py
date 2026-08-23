import os
import uuid
from PIL import Image as PILImage
import io
import qrcode
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, render_template, request, redirect, url_for, flash, send_file, abort
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key-change-in-production')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///accreditation.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs('static/qrcodes', exist_ok=True)

db = SQLAlchemy(app)
login_manager = LoginManager(app)
login_manager.login_view = 'login'

ALLOWED_EXTENSIONS = {'pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(20), default='trainer')
    name = db.Column(db.String(100), nullable=False)
    position = db.Column(db.String(100))
    place_of_work = db.Column(db.String(200))
    country = db.Column(db.String(100))
    phone = db.Column(db.String(30))
    organization = db.Column(db.String(200))
    social_links = db.Column(db.Text)
    training_type = db.Column(db.String(100))
    certificate_types = db.Column(db.Text)
    terms_accepted = db.Column(db.Boolean, default=False)
    is_expert = db.Column(db.Boolean, default=False)
    subscription_expiry = db.Column(db.DateTime)
    referral_code = db.Column(db.String(20), unique=True)
    used_referral = db.Column(db.String(20))
    discount_credit = db.Column(db.Boolean, default=False)
    status = db.Column(db.String(30), default='applied')
    payment_method = db.Column(db.String(20))
    payment_completed = db.Column(db.Boolean, default=False)
    accreditation_number = db.Column(db.String(50))
    entity_type = db.Column(db.String(20), default='trainer')  # trainer, center
    accreditation_date = db.Column(db.DateTime)
    accreditation_expiry = db.Column(db.DateTime)
    account_status = db.Column(db.String(20), default='active')  # active, inactive, payment_due
    billing_type = db.Column(db.String(20), default='free')  # free, per_certificate, per_batch
    logo_path = db.Column(db.String(255))          # approved logo (shown on profile + certificates)
    pending_logo_path = db.Column(db.String(255))  # uploaded logo awaiting admin approval
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    courses = db.relationship('Course', backref='trainer', lazy=True)
    certificates = db.relationship('Certificate', backref='trainer', lazy=True)
    
    @property
    def accreditation_expired(self):
        return bool(self.accreditation_expiry and self.accreditation_expiry < datetime.utcnow())

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)
    
    def generate_referral_code(self):
        self.referral_code = str(uuid.uuid4())[:8].upper()


COURSE_DOCUMENTS = [
    ('handouts_file', 'Course Handouts'),
    ('pretest_file', 'Pre-Test'),
    ('posttest_file', 'Post-Test'),
    ('cv_file', 'Trainer CV'),
    ('evaluation_file', 'Evaluation Form'),
    ('picture_consent_file', 'Picture Consent'),
    ('trainer_consent_file', 'Trainer Consent'),
]


class Course(db.Model):
    __tablename__ = 'courses'
    id = db.Column(db.Integer, primary_key=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    objectives = db.Column(db.Text)
    target_audience = db.Column(db.Text)
    course_number = db.Column(db.String(50))
    status = db.Column(db.String(30), default='pending')
    handouts_file = db.Column(db.String(255))
    pretest_file = db.Column(db.String(255))
    posttest_file = db.Column(db.String(255))
    cv_file = db.Column(db.String(255))
    evaluation_file = db.Column(db.String(255))
    picture_consent_file = db.Column(db.String(255))
    trainer_consent_file = db.Column(db.String(255))
    refund_policy = db.Column(db.Boolean, default=False)
    cancellation_policy = db.Column(db.Boolean, default=False)
    discrimination_policy = db.Column(db.Boolean, default=False)
    confidentiality_policy = db.Column(db.Boolean, default=False)
    health_safety_policy = db.Column(db.Boolean, default=False)

    @property
    def document_checklist(self):
        return [{'field': f, 'label': label, 'filename': getattr(self, f)}
                for f, label in COURSE_DOCUMENTS]

    @property
    def missing_documents(self):
        return [label for f, label in COURSE_DOCUMENTS if not getattr(self, f)]
    admin_notes = db.Column(db.Text)
    cpd_hours = db.Column(db.Float, default=None)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    certificates = db.relationship('Certificate', backref='course', lazy=True)


class Certificate(db.Model):
    __tablename__ = 'certificates'
    id = db.Column(db.Integer, primary_key=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    student_name = db.Column(db.String(100), nullable=False)
    hours = db.Column(db.Float, nullable=False)
    certificate_id = db.Column(db.String(50), unique=True, nullable=False)
    issue_date = db.Column(db.DateTime, default=datetime.utcnow)
    qr_code_path = db.Column(db.String(255))
    is_paid = db.Column(db.Boolean, default=False)


class Agreement(db.Model):
    __tablename__ = 'agreements'
    id = db.Column(db.Integer, primary_key=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    file_path = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255))
    file_size = db.Column(db.Integer)
    uploaded_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    trainer = db.relationship('User', foreign_keys=[trainer_id], backref='agreements')


class Resource(db.Model):
    __tablename__ = 'resources'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(50), nullable=False, default='general')
    file_path = db.Column(db.String(255))
    is_template = db.Column(db.Boolean, default=True)
    is_required = db.Column(db.Boolean, default=False)
    input_type = db.Column(db.String(20), default='upload')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class AccreditationApplication(db.Model):
    __tablename__ = 'accreditation_applications'
    id = db.Column(db.Integer, primary_key=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    app_type = db.Column(db.String(30), nullable=False)  # conference, trainer, online_course
    status = db.Column(db.String(30), default='pending')  # pending, approved, rejected, changes_requested
    admin_notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Common fields
    title = db.Column(db.String(300), nullable=False)
    description = db.Column(db.Text)
    objectives = db.Column(db.Text)
    target_audience = db.Column(db.Text)
    cpd_hours = db.Column(db.Float)
    training_type = db.Column(db.String(100))

    # Conference-specific
    conference_date = db.Column(db.String(100))
    conference_end_date = db.Column(db.String(100))
    venue = db.Column(db.String(300))
    is_online = db.Column(db.Boolean, default=False)
    expected_attendees = db.Column(db.Integer)
    organizing_body = db.Column(db.String(300))
    conference_website = db.Column(db.String(300))
    speakers_summary = db.Column(db.Text)
    agenda_file = db.Column(db.String(255))
    speaker_profiles_file = db.Column(db.String(255))

    # Trainer-specific
    area_of_expertise = db.Column(db.String(300))
    years_experience = db.Column(db.Integer)
    qualifications_summary = db.Column(db.Text)
    linkedin_profile = db.Column(db.String(300))
    training_methodology = db.Column(db.Text)
    qualifications_file = db.Column(db.String(255))
    sample_materials_file = db.Column(db.String(255))
    references_file = db.Column(db.String(255))

    # Online course-specific
    platform_name = db.Column(db.String(200))
    course_url = db.Column(db.String(500))
    course_duration_hours = db.Column(db.Float)
    assessment_methods = db.Column(db.Text)
    delivery_format = db.Column(db.String(100))
    syllabus_file = db.Column(db.String(255))
    certificate_sample_file = db.Column(db.String(255))
    course_materials_file = db.Column(db.String(255))

    trainer = db.relationship('User', backref='accreditation_applications')


RESOURCE_CATEGORIES = [
    ('policies', 'Policies & Agreements'),
    ('course_info', 'Course Information'),
    ('assessments', 'Assessments & Tests'),
    ('consent', 'Consent Forms'),
    ('communications', 'Communications & Forms'),
    ('general', 'General Resources')
]

RESOURCE_TEMPLATES = [
    {'category': 'policies', 'title': 'Refund Policy', 'description': 'Policy for course refunds', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'policies', 'title': 'Cancellation Policy', 'description': 'Policy for course cancellations', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'policies', 'title': 'Non-Discrimination Policy', 'description': 'Equal opportunity and non-discrimination policy', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'policies', 'title': 'Confidentiality Policy', 'description': 'Data protection and confidentiality agreement', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'policies', 'title': 'Health & Safety Policy', 'description': 'Health and safety guidelines', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'course_info', 'title': 'Course Title', 'description': 'Enter your course title', 'input_type': 'text', 'is_required': True},
    {'category': 'course_info', 'title': 'Course Objectives/Outcomes', 'description': 'Learning objectives or upload document', 'input_type': 'text_upload', 'is_required': True},
    {'category': 'course_info', 'title': 'Target Audience', 'description': 'Describe your target audience', 'input_type': 'text', 'is_required': True},
    {'category': 'course_info', 'title': 'Handouts/Workbook', 'description': 'Course materials if applicable', 'input_type': 'upload', 'is_required': False},
    {'category': 'assessments', 'title': 'Pre-Test', 'description': 'Pre-course assessment if applicable', 'input_type': 'upload', 'is_required': False},
    {'category': 'assessments', 'title': 'Post-Test', 'description': 'Post-course assessment if applicable', 'input_type': 'upload', 'is_required': False},
    {'category': 'assessments', 'title': 'Evaluation Form', 'description': 'Upload your own or use our template', 'input_type': 'upload_template', 'is_required': True},
    {'category': 'consent', 'title': 'Trainer/Author CV', 'description': 'Upload your curriculum vitae', 'input_type': 'upload', 'is_required': True},
    {'category': 'consent', 'title': 'Picture Consent Form', 'description': 'Photo consent for attendees', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'consent', 'title': 'Trainer Consent Form', 'description': 'Sign or download trainer consent', 'input_type': 'download_sign', 'is_required': True},
    {'category': 'communications', 'title': 'Pre-Course Communication', 'description': 'Warming up materials for participants', 'input_type': 'upload', 'is_required': False},
    {'category': 'communications', 'title': 'Logistics & Evaluation Form', 'description': 'Online form for logistics and evaluation', 'input_type': 'upload_template', 'is_required': False},
]


@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))


def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or current_user.role != 'admin':
            abort(403)
        return f(*args, **kwargs)
    return decorated_function


def accredited_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or current_user.status != 'accredited':
            flash('You must be accredited to access this feature.', 'warning')
            return redirect(url_for('dashboard'))
        return f(*args, **kwargs)
    return decorated_function


def generate_accreditation_number():
    """Generate a unique accreditation number like CPD-2026-00042."""
    year = datetime.utcnow().year
    for _ in range(20):
        serial = uuid.uuid4().int % 100000
        number = f"CPD-{year}-{serial:05d}"
        if not User.query.filter_by(accreditation_number=number).first():
            return number
    return f"CPD-{year}-{uuid.uuid4().hex[:8].upper()}"


def issuance_block_reason(user):
    """Return a message explaining why the user cannot issue certificates, or None if allowed."""
    if user.account_status == 'inactive':
        return 'Your account is inactive. Please contact the CPD Standards Office.'
    if user.account_status == 'payment_due':
        return 'Your subscription payment is due. Please settle the subscription to issue certificates.'
    if user.accreditation_expired:
        return 'Your accreditation has expired. Please contact the CPD Standards Office to renew it.'
    return None


def issuance_allowed(f):
    """Block certificate issuance for inactive / payment-due / expired accounts."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        reason = issuance_block_reason(current_user)
        if reason:
            flash(reason, 'warning')
            return redirect(url_for('dashboard'))
        return f(*args, **kwargs)
    return decorated_function


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/register', methods=['GET', 'POST'])
def register():
    referral = request.args.get('ref', '')
    if request.method == 'POST':
        email = request.form.get('email')
        password = request.form.get('password')
        name = request.form.get('name')
        
        if User.query.filter_by(email=email).first():
            flash('Email already registered.', 'error')
            return redirect(url_for('register'))
        
        user = User(
            email=email,
            name=name,
            position=request.form.get('position'),
            place_of_work=request.form.get('place_of_work'),
            country=request.form.get('country'),
            phone=request.form.get('phone'),
            organization=request.form.get('organization'),
            social_links=request.form.get('social_links'),
            training_type=request.form.get('training_type'),
            certificate_types=request.form.get('certificate_types'),
            terms_accepted=request.form.get('terms_accepted') == 'on',
            is_expert=request.form.get('is_expert') == 'on',
            used_referral=request.form.get('referral_code'),
            status='applied'
        )
        user.set_password(password)
        user.generate_referral_code()
        user.subscription_expiry = datetime.utcnow() + timedelta(days=365)
        
        if user.used_referral:
            referrer = User.query.filter_by(referral_code=user.used_referral).first()
            if referrer:
                referrer.discount_credit = True
        
        db.session.add(user)
        db.session.commit()
        
        flash('Registration successful! Your application is under review.', 'success')
        return redirect(url_for('login'))
    
    return render_template('register.html', referral=referral)


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form.get('email')
        password = request.form.get('password')
        user = User.query.filter_by(email=email).first()
        
        if user and user.check_password(password):
            if user.role != 'admin' and user.account_status == 'inactive':
                flash('Your account is inactive. Please contact the CPD Standards Office.', 'error')
                return render_template('login.html')
            login_user(user)
            return redirect(url_for('dashboard'))
        flash('Invalid email or password.', 'error')
    
    return render_template('login.html')


@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('index'))


@app.route('/dashboard')
@login_required
def dashboard():
    if current_user.role == 'admin':
        return redirect(url_for('admin_dashboard'))
    
    renewal_alert = False
    if current_user.subscription_expiry:
        days_left = (current_user.subscription_expiry - datetime.utcnow()).days
        if days_left < 60:
            renewal_alert = True
    
    courses = Course.query.filter_by(trainer_id=current_user.id).all()
    certificates = Certificate.query.filter_by(trainer_id=current_user.id).all()
    agreements = Agreement.query.filter_by(trainer_id=current_user.id).order_by(Agreement.created_at.desc()).all()
    
    return render_template('dashboard.html', 
                         renewal_alert=renewal_alert,
                         courses=courses,
                         certificates=certificates,
                         agreements=agreements,
                         issuance_block=issuance_block_reason(current_user))


@app.route('/profile', methods=['GET', 'POST'])
@login_required
def profile():
    if request.method == 'POST':
        current_user.name = request.form.get('name')
        current_user.position = request.form.get('position')
        current_user.place_of_work = request.form.get('place_of_work')
        current_user.country = request.form.get('country')
        current_user.phone = request.form.get('phone')
        current_user.organization = request.form.get('organization')
        current_user.social_links = request.form.get('social_links')
        current_user.training_type = request.form.get('training_type')
        current_user.certificate_types = request.form.get('certificate_types')
        db.session.commit()
        flash('Profile updated successfully.', 'success')
    
    return render_template('profile.html')


MAX_LOGO_SIZE = 2 * 1024 * 1024  # 2 MB
LOGO_EXTENSIONS = {'png', 'jpg', 'jpeg'}
LOGO_FOLDER = os.path.join('static', 'logos')


def _delete_logo_file(path):
    if path and os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass


@app.route('/profile/logo', methods=['POST'])
@login_required
def upload_logo():
    file = request.files.get('logo_file')
    if not file or not file.filename:
        flash('Please choose a logo image to upload.', 'error')
        return redirect(url_for('profile'))
    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
    if ext not in LOGO_EXTENSIONS:
        flash('Logo must be a PNG or JPG image.', 'error')
        return redirect(url_for('profile'))
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > MAX_LOGO_SIZE:
        flash('Logo file is too large. Maximum size is 2 MB.', 'error')
        return redirect(url_for('profile'))
    # Validate it is a real image and re-encode it to strip any embedded content
    try:
        img = PILImage.open(file)
        if img.format not in ('PNG', 'JPEG'):
            raise ValueError('unsupported format')
        if img.width > 3000 or img.height > 3000:
            flash('Logo dimensions are too large. Maximum is 3000x3000 pixels.', 'error')
            return redirect(url_for('profile'))
        img.load()
    except Exception:
        flash('The uploaded file is not a valid PNG or JPG image.', 'error')
        return redirect(url_for('profile'))
    os.makedirs(LOGO_FOLDER, exist_ok=True)
    filename = f"logo_{current_user.id}_{uuid.uuid4().hex[:8]}.{ext}"
    filepath = os.path.join(LOGO_FOLDER, filename)
    if img.format == 'JPEG':
        img.convert('RGB').save(filepath, 'JPEG', quality=90)
    else:
        img.save(filepath, 'PNG')
    old_pending = current_user.pending_logo_path
    current_user.pending_logo_path = filepath
    db.session.commit()
    # remove the replaced pending file only after the DB update succeeds
    _delete_logo_file(old_pending)
    flash('Logo uploaded. It will appear on your profile and certificates once approved by the admin.', 'success')
    return redirect(url_for('profile'))


@app.route('/admin/user/<int:user_id>/logo/approve', methods=['POST'])
@login_required
@admin_required
def admin_approve_logo(user_id):
    user = User.query.get_or_404(user_id)
    if not user.pending_logo_path:
        flash('No pending logo for this user.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    old_logo = user.logo_path
    user.logo_path = user.pending_logo_path
    user.pending_logo_path = None
    db.session.commit()
    _delete_logo_file(old_logo)
    flash(f'Logo approved for {user.name}.', 'success')
    return redirect(url_for('admin_view_user', user_id=user.id))


@app.route('/admin/user/<int:user_id>/logo/reject', methods=['POST'])
@login_required
@admin_required
def admin_reject_logo(user_id):
    user = User.query.get_or_404(user_id)
    if not user.pending_logo_path:
        flash('No pending logo for this user.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    rejected = user.pending_logo_path
    user.pending_logo_path = None
    db.session.commit()
    _delete_logo_file(rejected)
    flash(f'Pending logo rejected for {user.name}.', 'success')
    return redirect(url_for('admin_view_user', user_id=user.id))


@app.route('/payment', methods=['GET', 'POST'])
@login_required
def payment():
    if current_user.status != 'pending_payment':
        return redirect(url_for('dashboard'))
    
    if request.method == 'POST':
        payment_method = request.form.get('payment_method')
        current_user.payment_method = payment_method
        current_user.payment_completed = True
        current_user.status = 'active'
        db.session.commit()
        flash('Payment successful! You can now submit your training materials.', 'success')
        return redirect(url_for('dashboard'))
    
    return render_template('payment.html')


@app.route('/courses/new', methods=['GET', 'POST'])
@login_required
def new_course():
    if current_user.status not in ['active', 'accredited']:
        flash('You must complete payment before submitting courses.', 'warning')
        return redirect(url_for('dashboard'))
    
    if request.method == 'POST':
        cpd_hours_val = request.form.get('cpd_hours')
        course = Course(
            trainer_id=current_user.id,
            title=request.form.get('title'),
            objectives=request.form.get('objectives'),
            target_audience=request.form.get('target_audience'),
            course_number=f"CPD-{uuid.uuid4().hex[:8].upper()}",
            cpd_hours=float(cpd_hours_val) if cpd_hours_val else None,
            refund_policy=request.form.get('refund_policy') == 'on',
            cancellation_policy=request.form.get('cancellation_policy') == 'on',
            discrimination_policy=request.form.get('discrimination_policy') == 'on',
            confidentiality_policy=request.form.get('confidentiality_policy') == 'on',
            health_safety_policy=request.form.get('health_safety_policy') == 'on',
            status='pending'
        )
        
        file_fields = ['handouts', 'pretest', 'posttest', 'cv', 'evaluation', 'picture_consent', 'trainer_consent']
        for field in file_fields:
            file = request.files.get(f'{field}_file')
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.id}_{field}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                setattr(course, f'{field}_file', filename)
        
        db.session.add(course)
        db.session.commit()
        flash('Course submitted for review!', 'success')
        return redirect(url_for('my_courses'))
    
    return render_template('new_course.html')


@app.route('/courses')
@login_required
def my_courses():
    courses = Course.query.filter_by(trainer_id=current_user.id).all()
    return render_template('my_courses.html', courses=courses)


@app.route('/courses/<int:course_id>/edit', methods=['GET', 'POST'])
@login_required
def edit_course(course_id):
    course = Course.query.get_or_404(course_id)
    if course.trainer_id != current_user.id:
        abort(403)
    
    if request.method == 'POST':
        course.title = request.form.get('title')
        course.objectives = request.form.get('objectives')
        course.target_audience = request.form.get('target_audience')
        course.refund_policy = request.form.get('refund_policy') == 'on'
        course.cancellation_policy = request.form.get('cancellation_policy') == 'on'
        course.discrimination_policy = request.form.get('discrimination_policy') == 'on'
        course.confidentiality_policy = request.form.get('confidentiality_policy') == 'on'
        course.health_safety_policy = request.form.get('health_safety_policy') == 'on'
        # Approved courses keep their approval when completing documents;
        # other statuses go back to review
        if course.status != 'approved':
            course.status = 'pending'
        
        file_fields = ['handouts', 'pretest', 'posttest', 'cv', 'evaluation', 'picture_consent', 'trainer_consent']
        for field in file_fields:
            file = request.files.get(f'{field}_file')
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.id}_{field}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                setattr(course, f'{field}_file', filename)
        
        db.session.commit()
        if course.status == 'approved':
            flash('Course documents updated.', 'success')
        else:
            flash('Course updated and resubmitted for review!', 'success')
        return redirect(url_for('my_courses'))
    
    return render_template('edit_course.html', course=course)


@app.route('/certificates/issue', methods=['GET', 'POST'])
@login_required
@accredited_required
@issuance_allowed
def issue_certificate():
    courses = Course.query.filter_by(trainer_id=current_user.id, status='approved').all()
    course_hours = {str(c.id): c.cpd_hours for c in courses if c.cpd_hours is not None}
    
    if request.method == 'POST':
        course_id = request.form.get('course_id')
        student_name = request.form.get('student_name')
        hours = float(request.form.get('hours'))
        
        course = Course.query.get_or_404(course_id)
        if course.trainer_id != current_user.id:
            abort(403)
        
        cert_id = f"CERT-{uuid.uuid4().hex[:10].upper()}"
        
        certificate = Certificate(
            trainer_id=current_user.id,
            course_id=course_id,
            student_name=student_name,
            hours=hours,
            certificate_id=cert_id,
            is_paid=(current_user.billing_type or 'free') == 'free'
        )
        
        verify_url = request.host_url + f"verify/{cert_id}"
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(verify_url)
        qr.make(fit=True)
        qr_img = qr.make_image(fill_color="black", back_color="white")
        qr_path = f"static/qrcodes/{cert_id}.png"
        qr_img.save(qr_path)
        certificate.qr_code_path = qr_path
        
        db.session.add(certificate)
        db.session.commit()
        
        flash('Certificate issued successfully!', 'success')
        return redirect(url_for('download_certificate', cert_id=cert_id))
    
    return render_template('issue_certificate.html', courses=courses, course_hours=course_hours)


BULK_NAME_HEADERS = {'name', 'trainee name', 'trainee_name', 'student name', 'student_name',
                     'الاسم', 'اسم المتدرب', 'اسم الطالب', 'اسم المدرب'}
BULK_HOURS_HEADERS = {'hours', 'cpd hours', 'cpd_hours', 'الساعات', 'ساعات', 'عدد الساعات'}


def _bulk_rows_to_entries(raw_rows):
    """Convert raw rows (lists of cell strings) to a list of (name, hours_str) tuples.
    The first non-empty row is treated as a header if it contains a recognized name column."""
    rows = [r for r in raw_rows if any((c or '').strip() for c in r)]
    if not rows:
        return []
    name_idx, hours_idx = 0, 1
    first = [(c or '').strip().lower() for c in rows[0]]
    if any(c in BULK_NAME_HEADERS for c in first):
        for i, c in enumerate(first):
            if c in BULK_NAME_HEADERS:
                name_idx = i
            elif c in BULK_HOURS_HEADERS:
                hours_idx = i
        rows = rows[1:]
    entries = []
    for row in rows:
        name = (row[name_idx] or '').strip() if len(row) > name_idx else ''
        if not name:
            continue
        hours = (row[hours_idx] or '').strip() if len(row) > hours_idx else ''
        entries.append((name, hours))
    return entries


BULK_MAX_ROWS = 2000


def parse_bulk_entries(upload_file, pasted_text):
    """Extract (name, hours_str) entries from an uploaded CSV/Excel file and/or pasted text."""
    entries = []
    if upload_file and upload_file.filename:
        filename = upload_file.filename.lower()
        if filename.endswith(('.xlsx', '.xlsm')):
            from openpyxl import load_workbook
            wb = load_workbook(upload_file, read_only=True, data_only=True)
            ws = wb.active
            raw_rows = []
            for i, row in enumerate(ws.iter_rows(values_only=True)):
                if i >= BULK_MAX_ROWS:
                    break
                raw_rows.append(['' if cell is None else str(cell) for cell in row[:10]])
            wb.close()
            entries.extend(_bulk_rows_to_entries(raw_rows))
        elif filename.endswith('.csv'):
            import csv
            from io import StringIO
            content = upload_file.read().decode('utf-8-sig')
            raw_rows = [list(row) for row in list(csv.reader(StringIO(content)))[:BULK_MAX_ROWS]]
            entries.extend(_bulk_rows_to_entries(raw_rows))
        else:
            raise ValueError('unsupported file type')
    if pasted_text:
        for line in pasted_text.splitlines():
            line = line.strip()
            if not line:
                continue
            name, hours = line, ''
            if '\t' in line:
                parts = line.split('\t')
                name, hours = parts[0].strip(), parts[1].strip() if len(parts) > 1 else ''
            elif ',' in line:
                head, _, tail = line.rpartition(',')
                try:
                    float(tail.strip())
                    name, hours = head.strip(), tail.strip()
                except ValueError:
                    pass
            if name and name.lower() not in BULK_NAME_HEADERS:
                entries.append((name, hours))
    return entries


@app.route('/certificates/bulk', methods=['GET', 'POST'])
@login_required
@accredited_required
@issuance_allowed
def bulk_certificates():
    courses = Course.query.filter_by(trainer_id=current_user.id, status='approved').all()
    issued_certificates = []
    
    if request.method == 'POST':
        course_id = request.form.get('course_id')
        upload_file = request.files.get('csv_file')
        pasted_names = (request.form.get('names_text') or '').strip()
        
        course = Course.query.get_or_404(course_id)
        if course.trainer_id != current_user.id:
            abort(403)
        
        if not (upload_file and upload_file.filename) and not pasted_names:
            flash('Please upload an Excel/CSV file or paste the trainee names.', 'error')
        else:
            try:
                entries = parse_bulk_entries(upload_file, pasted_names)
            except Exception:
                entries = None
                flash('Could not read the uploaded file. Please upload a valid Excel (.xlsx) or CSV file.', 'error')
            
            skipped = 0
            if entries:
                # Skip names that exceed the database limit and duplicates within this submission
                seen = set()
                cleaned = []
                for student_name, hours_str in entries:
                    key = ' '.join(student_name.split()).lower()
                    if len(student_name) > 100 or key in seen:
                        skipped += 1
                        continue
                    seen.add(key)
                    cleaned.append((student_name, hours_str))
                entries = cleaned
            
            if entries is not None and not entries:
                flash('No valid trainee names found in the provided data.', 'warning')
            elif entries:
                import math
                qr_paths = []
                try:
                    for student_name, hours_str in entries:
                        hours = None
                        if course.cpd_hours is not None:
                            hours = course.cpd_hours
                        else:
                            try:
                                hours = float(hours_str)
                            except (TypeError, ValueError):
                                hours = 1.0
                            if not math.isfinite(hours) or hours <= 0 or hours > 1000:
                                hours = 1.0
                        
                        cert_id = f"CERT-{uuid.uuid4().hex[:10].upper()}"
                        
                        certificate = Certificate(
                            trainer_id=current_user.id,
                            course_id=course_id,
                            student_name=student_name,
                            hours=hours,
                            certificate_id=cert_id,
                            is_paid=(current_user.billing_type or 'free') == 'free'
                        )
                        
                        verify_url = request.host_url + f"verify/{cert_id}"
                        qr = qrcode.QRCode(version=1, box_size=10, border=5)
                        qr.add_data(verify_url)
                        qr.make(fit=True)
                        qr_img = qr.make_image(fill_color="black", back_color="white")
                        qr_path = f"static/qrcodes/{cert_id}.png"
                        qr_img.save(qr_path)
                        qr_paths.append(qr_path)
                        certificate.qr_code_path = qr_path
                        
                        db.session.add(certificate)
                        issued_certificates.append({
                            'name': student_name,
                            'hours': hours,
                            'cert_id': cert_id
                        })
                    
                    db.session.commit()
                    message = f'Successfully issued {len(issued_certificates)} certificates!'
                    if skipped:
                        message += f' ({skipped} duplicate or invalid rows were skipped.)'
                    flash(message, 'success')
                except Exception:
                    db.session.rollback()
                    issued_certificates = []
                    for path in qr_paths:
                        try:
                            os.remove(path)
                        except OSError:
                            pass
                    flash('Something went wrong while issuing the certificates. No certificates were issued — please try again.', 'error')
    
    return render_template('bulk_certificates.html', courses=courses, issued_certificates=issued_certificates)


@app.route('/certificates/download/<cert_id>')
@login_required
def download_certificate(cert_id):
    certificate = Certificate.query.filter_by(certificate_id=cert_id).first_or_404()
    if certificate.trainer_id != current_user.id and current_user.role != 'admin':
        abort(403)
    
    course = Course.query.get(certificate.course_id)
    trainer = User.query.get(certificate.trainer_id)
    
    buffer = io.BytesIO()
    p = canvas.Canvas(buffer, pagesize=landscape(A4))
    width, height = landscape(A4)
    
    p.setFillColor(HexColor('#1d4ed8'))
    p.rect(0, 0, width, height, fill=1, stroke=0)
    
    p.setFillColor(HexColor('#FFFFFF'))
    margin = 40
    p.roundRect(margin, margin, width - 2*margin, height - 2*margin, 20, fill=1, stroke=0)
    
    p.setFillColor(HexColor('#1a365d'))
    p.setFont("Helvetica-Bold", 36)
    p.drawCentredString(width/2, height - 120, "CERTIFICATE OF COMPLETION")
    
    p.setFont("Helvetica", 14)
    p.drawCentredString(width/2, height - 150, "CPD Standards Office")
    
    p.setFont("Helvetica", 16)
    p.drawCentredString(width/2, height - 200, "This is to certify that")
    
    p.setFillColor(HexColor('#1d4ed8'))
    p.setFont("Helvetica-Bold", 28)
    p.drawCentredString(width/2, height - 240, certificate.student_name)
    
    p.setFillColor(HexColor('#1a365d'))
    p.setFont("Helvetica", 16)
    p.drawCentredString(width/2, height - 280, "has successfully completed the training course")
    
    p.setFillColor(HexColor('#1d4ed8'))
    p.setFont("Helvetica-Bold", 22)
    p.drawCentredString(width/2, height - 320, course.title)
    
    p.setFillColor(HexColor('#1a365d'))
    p.setFont("Helvetica", 14)
    p.drawCentredString(width/2, height - 360, f"Duration: {certificate.hours} CPD Hours")
    p.drawCentredString(width/2, height - 380, f"Date: {certificate.issue_date.strftime('%B %d, %Y')}")
    
    p.setFont("Helvetica", 12)
    p.drawCentredString(width/2, height - 420, f"Certificate ID: {certificate.certificate_id}")
    p.drawCentredString(width/2, height - 440, f"Course Number: {course.course_number}")
    p.drawCentredString(width/2, height - 460, f"Accreditation: {trainer.accreditation_number or 'CPD-ACC-' + str(trainer.id).zfill(5)}")
    
    if certificate.qr_code_path and os.path.exists(certificate.qr_code_path):
        p.drawImage(certificate.qr_code_path, width - 150, 60, width=80, height=80)
        p.setFont("Helvetica", 8)
        p.drawCentredString(width - 110, 50, "Scan to verify")
    
    logo_path = 'static/logo.png'
    if os.path.exists(logo_path):
        p.drawImage(logo_path, 60, 60, width=80, height=80, preserveAspectRatio=True, mask='auto')

    # Trainer / training center approved logo (bottom center)
    if trainer.logo_path and os.path.exists(trainer.logo_path):
        p.drawImage(trainer.logo_path, width/2 - 40, 60, width=80, height=80,
                    preserveAspectRatio=True, mask='auto')
    
    p.save()
    buffer.seek(0)
    
    return send_file(
        buffer,
        as_attachment=True,
        download_name=f"certificate_{cert_id}.pdf",
        mimetype='application/pdf'
    )


@app.route('/verify/<cert_id>')
def verify_certificate(cert_id):
    certificate = Certificate.query.filter_by(certificate_id=cert_id).first()
    if certificate:
        course = Course.query.get(certificate.course_id)
        trainer = User.query.get(certificate.trainer_id)
        return render_template('verify.html', 
                             certificate=certificate, 
                             course=course, 
                             trainer=trainer,
                             valid=True)
    return render_template('verify.html', valid=False, cert_id=cert_id)


@app.route('/verify', methods=['GET', 'POST'])
def verify_page():
    if request.method == 'POST':
        cert_id = request.form.get('certificate_id')
        if cert_id:
            return redirect(url_for('verify_certificate', cert_id=cert_id))
    return render_template('verify_form.html')


@app.route('/search-certificates', methods=['GET', 'POST'])
def search_certificates():
    results = []
    search_query = ''
    search_type = 'name'
    
    if request.method == 'POST':
        search_query = request.form.get('query', '').strip()
        search_type = request.form.get('search_type', 'name')
        
        if search_query:
            if search_type == 'code':
                results = Certificate.query.filter(
                    Certificate.certificate_id.ilike(f'%{search_query}%')
                ).all()
            else:
                results = Certificate.query.filter(
                    Certificate.recipient_name.ilike(f'%{search_query}%')
                ).all()
    
    certificates_data = []
    for cert in results:
        course = Course.query.get(cert.course_id)
        certificates_data.append({
            'certificate': cert,
            'course': course
        })
    
    return render_template('search_certificates.html', 
                         results=certificates_data,
                         search_query=search_query,
                         search_type=search_type)


@app.route('/library')
@login_required
@accredited_required
def library():
    resources = Resource.query.all()
    return render_template('library.html', resources=resources)


@app.route('/accreditation')
@login_required
def my_accreditations():
    applications = AccreditationApplication.query.filter_by(trainer_id=current_user.id).order_by(AccreditationApplication.created_at.desc()).all()
    return render_template('accreditation/my_accreditations.html', applications=applications)


@app.route('/accreditation/conference/new', methods=['GET', 'POST'])
@login_required
def new_conference_accreditation():
    if request.method == 'POST':
        app_obj = AccreditationApplication(
            trainer_id=current_user.id,
            app_type='conference',
            title=request.form.get('title'),
            description=request.form.get('description'),
            objectives=request.form.get('objectives'),
            target_audience=request.form.get('target_audience'),
            cpd_hours=float(request.form.get('cpd_hours')) if request.form.get('cpd_hours') else None,
            training_type=request.form.get('training_type'),
            conference_date=request.form.get('conference_date'),
            conference_end_date=request.form.get('conference_end_date'),
            venue=request.form.get('venue'),
            is_online=request.form.get('is_online') == 'on',
            expected_attendees=int(request.form.get('expected_attendees')) if request.form.get('expected_attendees') else None,
            organizing_body=request.form.get('organizing_body'),
            conference_website=request.form.get('conference_website'),
            speakers_summary=request.form.get('speakers_summary'),
        )
        for field in ['agenda_file', 'speaker_profiles_file']:
            file = request.files.get(field)
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.id}_{field}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                setattr(app_obj, field, filename)
        db.session.add(app_obj)
        db.session.commit()
        flash('Conference accreditation application submitted!', 'success')
        return redirect(url_for('my_accreditations'))
    return render_template('accreditation/conference_form.html')


@app.route('/accreditation/trainer/new', methods=['GET', 'POST'])
@login_required
def new_trainer_accreditation():
    if request.method == 'POST':
        app_obj = AccreditationApplication(
            trainer_id=current_user.id,
            app_type='trainer',
            title=request.form.get('title'),
            description=request.form.get('description'),
            objectives=request.form.get('objectives'),
            target_audience=request.form.get('target_audience'),
            training_type=request.form.get('training_type'),
            area_of_expertise=request.form.get('area_of_expertise'),
            years_experience=int(request.form.get('years_experience')) if request.form.get('years_experience') else None,
            qualifications_summary=request.form.get('qualifications_summary'),
            linkedin_profile=request.form.get('linkedin_profile'),
            training_methodology=request.form.get('training_methodology'),
        )
        for field in ['qualifications_file', 'sample_materials_file', 'references_file']:
            file = request.files.get(field)
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.id}_{field}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                setattr(app_obj, field, filename)
        db.session.add(app_obj)
        db.session.commit()
        flash('Trainer accreditation application submitted!', 'success')
        return redirect(url_for('my_accreditations'))
    return render_template('accreditation/trainer_form.html')


@app.route('/accreditation/online-course/new', methods=['GET', 'POST'])
@login_required
def new_online_course_accreditation():
    if request.method == 'POST':
        app_obj = AccreditationApplication(
            trainer_id=current_user.id,
            app_type='online_course',
            title=request.form.get('title'),
            description=request.form.get('description'),
            objectives=request.form.get('objectives'),
            target_audience=request.form.get('target_audience'),
            cpd_hours=float(request.form.get('cpd_hours')) if request.form.get('cpd_hours') else None,
            platform_name=request.form.get('platform_name'),
            course_url=request.form.get('course_url'),
            course_duration_hours=float(request.form.get('course_duration_hours')) if request.form.get('course_duration_hours') else None,
            assessment_methods=request.form.get('assessment_methods'),
            delivery_format=request.form.get('delivery_format'),
        )
        for field in ['syllabus_file', 'certificate_sample_file', 'course_materials_file']:
            file = request.files.get(field)
            if file and file.filename and allowed_file(file.filename):
                filename = secure_filename(f"{current_user.id}_{field}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                setattr(app_obj, field, filename)
        db.session.add(app_obj)
        db.session.commit()
        flash('Online course accreditation application submitted!', 'success')
        return redirect(url_for('my_accreditations'))
    return render_template('accreditation/online_course_form.html')


@app.route('/accreditation/<int:app_id>')
@login_required
def view_accreditation(app_id):
    application = AccreditationApplication.query.get_or_404(app_id)
    if application.trainer_id != current_user.id and current_user.role != 'admin':
        abort(403)
    return render_template('accreditation/view_application.html', application=application)


@app.route('/admin')
@login_required
@admin_required
def admin_dashboard():
    applied_users = User.query.filter_by(status='applied').all()
    pending_payment = User.query.filter_by(status='pending_payment').all()
    active_users = User.query.filter_by(status='active').all()
    pending_courses = Course.query.filter_by(status='pending').all()
    all_trainers = User.query.filter_by(role='trainer').all()
    pending_accreditations = AccreditationApplication.query.filter_by(status='pending').order_by(AccreditationApplication.created_at.desc()).all()
    pending_logos = User.query.filter(User.pending_logo_path.isnot(None)).all()
    
    return render_template('admin/dashboard.html',
                         applied_users=applied_users,
                         pending_payment=pending_payment,
                         active_users=active_users,
                         pending_courses=pending_courses,
                         all_trainers=all_trainers,
                         pending_accreditations=pending_accreditations,
                         pending_logos=pending_logos)


@app.route('/admin/accreditations')
@login_required
@admin_required
def admin_accreditations():
    status_filter = request.args.get('status', '')
    type_filter = request.args.get('app_type', '')
    search = request.args.get('search', '').strip()

    q = AccreditationApplication.query
    if status_filter:
        q = q.filter(AccreditationApplication.status == status_filter)
    if type_filter:
        q = q.filter(AccreditationApplication.app_type == type_filter)
    if search:
        q = q.filter(AccreditationApplication.title.ilike(f'%{search}%'))
    applications = q.order_by(AccreditationApplication.created_at.desc()).all()
    return render_template('admin/accreditations.html', applications=applications,
                           filters={'status': status_filter, 'app_type': type_filter, 'search': search})


@app.route('/admin/accreditation/<int:app_id>')
@login_required
@admin_required
def admin_view_accreditation(app_id):
    application = AccreditationApplication.query.get_or_404(app_id)
    return render_template('admin/view_accreditation.html', application=application)


@app.route('/admin/accreditation/<int:app_id>/approve')
@login_required
@admin_required
def admin_approve_accreditation(app_id):
    application = AccreditationApplication.query.get_or_404(app_id)
    application.status = 'approved'
    db.session.commit()
    flash(f'Accreditation "{application.title}" approved!', 'success')
    return redirect(url_for('admin_accreditations'))


@app.route('/admin/accreditation/<int:app_id>/reject', methods=['POST'])
@login_required
@admin_required
def admin_reject_accreditation(app_id):
    application = AccreditationApplication.query.get_or_404(app_id)
    application.status = 'rejected'
    application.admin_notes = request.form.get('notes', '')
    db.session.commit()
    flash(f'Accreditation "{application.title}" rejected.', 'info')
    return redirect(url_for('admin_accreditations'))


@app.route('/admin/accreditation/<int:app_id>/request-changes', methods=['POST'])
@login_required
@admin_required
def admin_accreditation_changes(app_id):
    application = AccreditationApplication.query.get_or_404(app_id)
    application.status = 'changes_requested'
    application.admin_notes = request.form.get('notes', '')
    db.session.commit()
    flash(f'Changes requested for "{application.title}".', 'info')
    return redirect(url_for('admin_accreditations'))


@app.route('/admin/users')
@login_required
@admin_required
def admin_users():
    user_search = request.args.get('user_search', '').strip()
    user_status = request.args.get('user_status', '')
    user_country = request.args.get('user_country', '')
    course_search = request.args.get('course_search', '').strip()
    course_status = request.args.get('course_status', '')
    course_trainer = request.args.get('course_trainer', '')
    
    user_query = User.query.filter(User.role != 'admin')
    if user_search:
        user_query = user_query.filter(
            db.or_(
                User.name.ilike(f'%{user_search}%'),
                User.email.ilike(f'%{user_search}%'),
                User.organization.ilike(f'%{user_search}%')
            )
        )
    if user_status:
        user_query = user_query.filter(User.status == user_status)
    if user_country:
        user_query = user_query.filter(User.country == user_country)
    
    users = user_query.order_by(User.created_at.desc()).all()
    
    course_query = Course.query
    if course_search:
        course_query = course_query.filter(
            db.or_(
                Course.title.ilike(f'%{course_search}%'),
                Course.course_number.ilike(f'%{course_search}%')
            )
        )
    if course_status:
        course_query = course_query.filter(Course.status == course_status)
    if course_trainer:
        course_query = course_query.filter(Course.trainer_id == int(course_trainer))
    
    courses = course_query.order_by(Course.created_at.desc()).all()
    
    countries = db.session.query(User.country).filter(User.country.isnot(None), User.country != '').distinct().all()
    countries = sorted([c[0] for c in countries])
    trainers = User.query.filter(User.role == 'trainer').order_by(User.name).all()
    
    return render_template('admin/users.html', 
                          users=users, 
                          courses=courses,
                          countries=countries,
                          trainers=trainers,
                          filters={
                              'user_search': user_search,
                              'user_status': user_status,
                              'user_country': user_country,
                              'course_search': course_search,
                              'course_status': course_status,
                              'course_trainer': course_trainer
                          })


@app.route('/admin/certificates')
@login_required
@admin_required
def admin_certificates():
    cert_search = request.args.get('cert_search', '').strip()
    cert_trainer = request.args.get('cert_trainer', '')
    cert_course = request.args.get('cert_course', '')
    date_from = request.args.get('date_from', '')
    date_to = request.args.get('date_to', '')
    
    cert_query = Certificate.query
    if cert_search:
        cert_query = cert_query.filter(
            db.or_(
                Certificate.student_name.ilike(f'%{cert_search}%'),
                Certificate.certificate_id.ilike(f'%{cert_search}%')
            )
        )
    if cert_trainer:
        cert_query = cert_query.filter(Certificate.trainer_id == int(cert_trainer))
    if cert_course:
        cert_query = cert_query.filter(Certificate.course_id == int(cert_course))
    if date_from:
        cert_query = cert_query.filter(Certificate.issue_date >= datetime.strptime(date_from, '%Y-%m-%d'))
    if date_to:
        cert_query = cert_query.filter(Certificate.issue_date <= datetime.strptime(date_to, '%Y-%m-%d') + timedelta(days=1))
    
    certificates = cert_query.order_by(Certificate.issue_date.desc()).all()
    trainers = User.query.filter(User.role == 'trainer').order_by(User.name).all()
    courses = Course.query.filter(Course.status == 'approved').order_by(Course.title).all()
    
    return render_template('admin/certificates.html',
                          certificates=certificates,
                          trainers=trainers,
                          courses=courses,
                          filters={
                              'cert_search': cert_search,
                              'cert_trainer': cert_trainer,
                              'cert_course': cert_course,
                              'date_from': date_from,
                              'date_to': date_to
                          })


@app.route('/admin/user/add', methods=['GET', 'POST'])
@login_required
@admin_required
def admin_add_user():
    if request.method == 'POST':
        email = request.form.get('email')
        name = request.form.get('name')
        password = request.form.get('password')
        status = request.form.get('status', 'applied')
        
        if User.query.filter_by(email=email).first():
            flash('Email already exists!', 'error')
            return redirect(url_for('admin_add_user'))
        
        user = User(
            email=email,
            name=name,
            role='trainer',
            status=status,
            entity_type=request.form.get('entity_type', 'trainer'),
            account_status=request.form.get('account_status', 'active'),
            billing_type=request.form.get('billing_type', 'free'),
            position=request.form.get('position'),
            organization=request.form.get('organization'),
            country=request.form.get('country'),
            phone=request.form.get('phone'),
            terms_accepted=True
        )
        user.set_password(password)
        user.generate_referral_code()
        
        # Accreditation number is always auto-generated on account creation
        user.accreditation_number = generate_accreditation_number()
        
        acc_date = request.form.get('accreditation_date')
        acc_expiry = request.form.get('accreditation_expiry')
        user.accreditation_date = datetime.strptime(acc_date, '%Y-%m-%d') if acc_date else datetime.utcnow()
        if acc_expiry:
            user.accreditation_expiry = datetime.strptime(acc_expiry, '%Y-%m-%d')
        else:
            user.accreditation_expiry = user.accreditation_date + timedelta(days=365)
        user.subscription_expiry = user.accreditation_expiry
        
        db.session.add(user)
        db.session.commit()
        flash(f'{"Training center" if user.entity_type == "center" else "Trainer"} account created! Accreditation No: {user.accreditation_number}', 'success')
        return redirect(url_for('admin_view_user', user_id=user.id))
    
    return render_template('admin/add_user.html')


@app.route('/admin/user/<int:user_id>/edit', methods=['GET', 'POST'])
@login_required
@admin_required
def admin_edit_user(user_id):
    user = User.query.get_or_404(user_id)
    
    if request.method == 'POST':
        user.name = request.form.get('name')
        user.position = request.form.get('position')
        user.organization = request.form.get('organization')
        user.country = request.form.get('country')
        user.phone = request.form.get('phone')
        user.place_of_work = request.form.get('place_of_work')
        user.training_type = request.form.get('training_type')
        user.certificate_types = request.form.get('certificate_types')
        user.social_links = request.form.get('social_links')
        user.accreditation_number = request.form.get('accreditation_number')
        user.entity_type = request.form.get('entity_type', user.entity_type or 'trainer')
        user.account_status = request.form.get('account_status', user.account_status or 'active')
        user.billing_type = request.form.get('billing_type', user.billing_type or 'free')
        
        acc_date = request.form.get('accreditation_date')
        user.accreditation_date = datetime.strptime(acc_date, '%Y-%m-%d') if acc_date else None
        acc_expiry = request.form.get('accreditation_expiry')
        user.accreditation_expiry = datetime.strptime(acc_expiry, '%Y-%m-%d') if acc_expiry else None
        
        expiry_date = request.form.get('subscription_expiry')
        if expiry_date:
            user.subscription_expiry = datetime.strptime(expiry_date, '%Y-%m-%d')
        else:
            user.subscription_expiry = None
        
        new_status = request.form.get('status')
        if new_status != user.status:
            user.status = new_status
            if new_status == 'accredited':
                if not user.accreditation_number:
                    user.accreditation_number = generate_accreditation_number()
                if not user.accreditation_date:
                    user.accreditation_date = datetime.utcnow()
                if not user.accreditation_expiry:
                    user.accreditation_expiry = user.accreditation_date + timedelta(days=365)
                if not user.subscription_expiry:
                    user.subscription_expiry = user.accreditation_expiry
        
        new_password = request.form.get('new_password')
        if new_password:
            user.set_password(new_password)
        
        db.session.commit()
        flash(f'User {user.name} updated successfully!', 'success')
        return redirect(url_for('admin_users'))
    
    return render_template('admin/edit_user.html', user=user)


@app.route('/admin/user/<int:user_id>/status/<status>')
@login_required
@admin_required
def admin_change_status(user_id, status):
    user = User.query.get_or_404(user_id)
    valid_statuses = ['applied', 'pending_payment', 'active', 'accredited', 'suspended', 'rejected']
    
    if status in valid_statuses:
        user.status = status
        if status == 'accredited':
            if not user.accreditation_number:
                user.accreditation_number = generate_accreditation_number()
            if not user.accreditation_date:
                user.accreditation_date = datetime.utcnow()
            if not user.accreditation_expiry:
                user.accreditation_expiry = user.accreditation_date + timedelta(days=365)
            if not user.subscription_expiry:
                user.subscription_expiry = user.accreditation_expiry
        db.session.commit()
        flash(f'Status for {user.name} changed to {status.replace("_", " ").title()}!', 'success')
    
    return redirect(url_for('admin_users'))


@app.route('/admin/user/<int:user_id>')
@login_required
@admin_required
def admin_view_user(user_id):
    user = User.query.get_or_404(user_id)
    courses = Course.query.filter_by(trainer_id=user.id).order_by(Course.created_at.desc()).all()
    certificates = Certificate.query.filter_by(trainer_id=user.id).order_by(Certificate.issue_date.desc()).all()
    applications = AccreditationApplication.query.filter_by(trainer_id=user.id).order_by(AccreditationApplication.created_at.desc()).all()
    agreements = Agreement.query.filter_by(trainer_id=user.id).order_by(Agreement.created_at.desc()).all()
    unpaid_count = Certificate.query.filter_by(trainer_id=user.id, is_paid=False).count()
    
    # Build the trainer journey timeline
    journey = [{'date': user.created_at, 'label': 'Account created', 'icon': 'user-plus', 'color': 'blue'}]
    if user.accreditation_date:
        journey.append({'date': user.accreditation_date, 'label': f'Accredited — No. {user.accreditation_number or "—"}', 'icon': 'award', 'color': 'green'})
    for a in applications:
        journey.append({'date': a.created_at, 'label': f'Submitted {a.app_type.replace("_", " ")} form: {a.title} ({a.status.replace("_", " ")})', 'icon': 'file-alt', 'color': 'indigo'})
    for c in courses:
        journey.append({'date': c.created_at, 'label': f'Course submitted: {c.title} ({c.status.replace("_", " ")})', 'icon': 'book', 'color': 'purple'})
    for g in agreements:
        journey.append({'date': g.created_at, 'label': f'Agreement uploaded: {g.title}', 'icon': 'file-signature', 'color': 'teal'})
    journey = sorted([j for j in journey if j['date']], key=lambda j: j['date'], reverse=True)
    
    return render_template('admin/view_user.html', user=user, courses=courses,
                           certificates=certificates, applications=applications,
                           agreements=agreements, unpaid_count=unpaid_count, journey=journey)


@app.route('/admin/user/<int:user_id>/course/add', methods=['POST'])
@login_required
@admin_required
def admin_add_course_for_trainer(user_id):
    user = User.query.get_or_404(user_id)
    title = (request.form.get('title') or '').strip()
    if not title:
        flash('Course title is required.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    
    cpd_hours = None
    try:
        raw = (request.form.get('cpd_hours') or '').strip()
        if raw:
            cpd_hours = float(raw)
    except ValueError:
        cpd_hours = None
    
    course = Course(
        trainer_id=user.id,
        title=title,
        course_number=(request.form.get('course_number') or '').strip() or f"CRS-{uuid.uuid4().hex[:6].upper()}",
        cpd_hours=cpd_hours,
        status='approved'
    )
    db.session.add(course)
    db.session.commit()
    flash(f'Accredited course "{title}" added for {user.name}.', 'success')
    return redirect(url_for('admin_view_user', user_id=user.id))


MAX_AGREEMENT_SIZE = 5 * 1024 * 1024  # 5 MB
AGREEMENT_EXTENSIONS = {'pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'}


@app.route('/admin/user/<int:user_id>/agreements/upload', methods=['POST'])
@login_required
@admin_required
def admin_upload_agreement(user_id):
    user = User.query.get_or_404(user_id)
    file = request.files.get('agreement_file')
    title = (request.form.get('title') or '').strip()
    
    if not file or not file.filename:
        flash('Please choose a file to upload.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    
    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
    if ext not in AGREEMENT_EXTENSIONS:
        flash('File type not allowed. Use PDF, Word, or image files.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > MAX_AGREEMENT_SIZE:
        flash('File is too large. Maximum size is 5 MB per file.', 'error')
        return redirect(url_for('admin_view_user', user_id=user.id))
    
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'agreements'), exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{secure_filename(file.filename)}"
    path = os.path.join(app.config['UPLOAD_FOLDER'], 'agreements', stored_name)
    file.save(path)
    
    agreement = Agreement(
        trainer_id=user.id,
        title=title or file.filename,
        file_path=path,
        original_filename=file.filename,
        file_size=size,
        uploaded_by=current_user.id
    )
    db.session.add(agreement)
    db.session.commit()
    flash('Agreement uploaded and saved.', 'success')
    return redirect(url_for('admin_view_user', user_id=user.id))


@app.route('/agreements/<int:agreement_id>/download')
@login_required
def download_agreement(agreement_id):
    agreement = Agreement.query.get_or_404(agreement_id)
    if current_user.role != 'admin' and agreement.trainer_id != current_user.id:
        abort(403)
    if not os.path.exists(agreement.file_path):
        abort(404)
    return send_file(agreement.file_path, as_attachment=True,
                     download_name=agreement.original_filename or os.path.basename(agreement.file_path))


@app.route('/admin/agreements/<int:agreement_id>/delete', methods=['POST'])
@login_required
@admin_required
def admin_delete_agreement(agreement_id):
    agreement = Agreement.query.get_or_404(agreement_id)
    user_id = agreement.trainer_id
    try:
        if os.path.exists(agreement.file_path):
            os.remove(agreement.file_path)
    except OSError:
        pass
    db.session.delete(agreement)
    db.session.commit()
    flash('Agreement deleted.', 'info')
    return redirect(url_for('admin_view_user', user_id=user_id))


@app.route('/admin/user/<int:user_id>/certificates/mark-paid', methods=['POST'])
@login_required
@admin_required
def admin_mark_certificates_paid(user_id):
    user = User.query.get_or_404(user_id)
    updated = Certificate.query.filter_by(trainer_id=user.id, is_paid=False).update({'is_paid': True})
    db.session.commit()
    flash(f'{updated} certificates marked as paid for {user.name}.', 'success')
    return redirect(url_for('admin_view_user', user_id=user.id))


@app.route('/admin/course/<int:course_id>/edit', methods=['GET', 'POST'])
@login_required
@admin_required
def admin_edit_course(course_id):
    course = Course.query.get_or_404(course_id)
    
    if request.method == 'POST':
        course.title = request.form.get('title')
        course.objectives = request.form.get('objectives')
        course.target_audience = request.form.get('target_audience')
        course.status = request.form.get('status')
        course.course_number = request.form.get('course_number')
        cpd_hours_val = request.form.get('cpd_hours')
        course.cpd_hours = float(cpd_hours_val) if cpd_hours_val else None
        new_trainer_id = request.form.get('trainer_id')
        if new_trainer_id:
            new_trainer = User.query.get(int(new_trainer_id))
            if new_trainer and new_trainer.role != 'admin':
                course.trainer_id = new_trainer.id
        
        db.session.commit()
        flash(f'Course "{course.title}" updated!', 'success')
        return redirect(url_for('admin_users'))
    
    trainers = User.query.filter(User.role != 'admin').order_by(User.name).all()
    return render_template('admin/edit_course.html', course=course, trainers=trainers)


@app.route('/admin/course/add', methods=['GET', 'POST'])
@login_required
@admin_required
def admin_add_course():
    trainers = User.query.filter(User.role != 'admin').order_by(User.name).all()
    
    if request.method == 'POST':
        title = (request.form.get('title') or '').strip()
        trainer_id = request.form.get('trainer_id')
        if not title or not trainer_id:
            flash('Course title and trainer are required.', 'error')
            return render_template('admin/add_course.html', trainers=trainers)
        trainer = User.query.get(int(trainer_id))
        if not trainer or trainer.role == 'admin':
            flash('Please choose a valid trainer or training center.', 'error')
            return render_template('admin/add_course.html', trainers=trainers)
        
        cpd_hours = None
        try:
            raw = (request.form.get('cpd_hours') or '').strip()
            if raw:
                cpd_hours = float(raw)
        except ValueError:
            cpd_hours = None
        
        course = Course(
            trainer_id=trainer.id,
            title=title,
            course_number=(request.form.get('course_number') or '').strip() or f"CRS-{uuid.uuid4().hex[:6].upper()}",
            cpd_hours=cpd_hours,
            objectives=(request.form.get('objectives') or '').strip() or None,
            target_audience=(request.form.get('target_audience') or '').strip() or None,
            status=request.form.get('status') or 'approved'
        )
        db.session.add(course)
        db.session.commit()
        flash(f'Course "{title}" added and assigned to {trainer.name}.', 'success')
        return redirect(url_for('admin_view_user', user_id=trainer.id))
    
    preselected = request.args.get('trainer_id', type=int)
    return render_template('admin/add_course.html', trainers=trainers, preselected=preselected)


@app.route('/admin/approve/<int:user_id>')
@login_required
@admin_required
def approve_user(user_id):
    user = User.query.get_or_404(user_id)
    user.status = 'pending_payment'
    db.session.commit()
    flash(f'User {user.name} approved. NDA email simulated.', 'success')
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/reject/<int:user_id>')
@login_required
@admin_required
def reject_user(user_id):
    user = User.query.get_or_404(user_id)
    user.status = 'rejected'
    db.session.commit()
    flash(f'User {user.name} rejected. Rejection email simulated.', 'info')
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/vip/<int:user_id>')
@login_required
@admin_required
def vip_override(user_id):
    user = User.query.get_or_404(user_id)
    user.payment_completed = True
    user.status = 'active'
    db.session.commit()
    flash(f'VIP override applied for {user.name}.', 'success')
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/course/<int:course_id>/approve')
@login_required
@admin_required
def approve_course(course_id):
    course = Course.query.get_or_404(course_id)
    course.status = 'approved'
    trainer = User.query.get(course.trainer_id)
    trainer.status = 'accredited'
    if not trainer.accreditation_number:
        trainer.accreditation_number = f"CPD-ACC-{str(trainer.id).zfill(5)}"
    db.session.commit()
    flash(f'Course "{course.title}" approved. Trainer is now accredited!', 'success')
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/course/<int:course_id>/request-changes', methods=['POST'])
@login_required
@admin_required
def request_course_changes(course_id):
    course = Course.query.get_or_404(course_id)
    course.status = 'changes_requested'
    course.admin_notes = request.form.get('notes')
    db.session.commit()
    flash(f'Change request sent for course "{course.title}".', 'info')
    return redirect(url_for('admin_dashboard'))


@app.route('/admin/resources', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_resources():
    if request.method == 'POST':
        action = request.form.get('action')
        
        if action == 'add_resource':
            title = request.form.get('title')
            description = request.form.get('description')
            category = request.form.get('category', 'general')
            input_type = request.form.get('input_type', 'upload')
            is_required = request.form.get('is_required') == 'on'
            file = request.files.get('file')
            
            filepath = None
            if file and file.filename:
                filename = secure_filename(file.filename)
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], 'resources', filename)
                os.makedirs(os.path.dirname(filepath), exist_ok=True)
                file.save(filepath)
            
            resource = Resource(
                title=title,
                description=description,
                category=category,
                input_type=input_type,
                is_required=is_required,
                file_path=filepath,
                is_template=True
            )
            db.session.add(resource)
            db.session.commit()
            flash('Resource added successfully!', 'success')
        
        elif action == 'upload_template':
            resource_id = request.form.get('resource_id')
            file = request.files.get('template_file')
            resource = Resource.query.get(resource_id)
            
            if resource and file and file.filename:
                filename = secure_filename(f"{resource.category}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], 'resources', filename)
                os.makedirs(os.path.dirname(filepath), exist_ok=True)
                file.save(filepath)
                resource.file_path = filepath
                db.session.commit()
                flash(f'Template uploaded for "{resource.title}"!', 'success')
        
        elif action == 'delete_resource':
            resource_id = request.form.get('resource_id')
            resource = Resource.query.get(resource_id)
            if resource:
                db.session.delete(resource)
                db.session.commit()
                flash('Resource deleted!', 'success')
        
        return redirect(url_for('manage_resources'))
    
    resources = Resource.query.order_by(Resource.category, Resource.title).all()
    resources_by_category = {}
    for resource in resources:
        cat_name = dict(RESOURCE_CATEGORIES).get(resource.category, 'General')
        if cat_name not in resources_by_category:
            resources_by_category[cat_name] = []
        resources_by_category[cat_name].append(resource)
    
    return render_template('admin/resources.html',
                         resources_by_category=resources_by_category,
                         categories=RESOURCE_CATEGORIES)


@app.route('/admin/resource/<int:resource_id>/toggle-required')
@login_required
@admin_required
def toggle_resource_required(resource_id):
    resource = Resource.query.get_or_404(resource_id)
    resource.is_required = not resource.is_required
    db.session.commit()
    status = 'Required' if resource.is_required else 'Optional'
    flash(f'"{resource.title}" is now {status}', 'success')
    return redirect(url_for('manage_resources'))


@app.route('/download/csv-template')
def download_csv_template():
    csv_content = "name,hours\nJohn Smith,8\nJane Doe,6\nAhmed Hassan,8\n"
    buffer = io.BytesIO()
    buffer.write(csv_content.encode('utf-8'))
    buffer.seek(0)
    return send_file(
        buffer,
        as_attachment=True,
        download_name='certificate_template.csv',
        mimetype='text/csv'
    )


@app.route('/certificates/template.xlsx')
@login_required
def download_excel_template():
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = 'Trainees'
    ws.append(['name', 'hours'])
    ws.append(['John Smith', 8])
    ws.append(['Jane Doe', 6])
    ws.append(['Ahmed Hassan', 8])
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return send_file(
        buffer,
        as_attachment=True,
        download_name='certificate_template.xlsx',
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )


@app.route('/download/<path:filename>')
@login_required
def download_file(filename):
    uploads_root = os.path.realpath(app.config['UPLOAD_FOLDER'])
    filepath = os.path.realpath(os.path.join(app.config['UPLOAD_FOLDER'], filename))
    # Prevent path traversal outside the uploads folder
    if not filepath.startswith(uploads_root + os.sep):
        abort(403)
    # Agreements are private — they must go through the authorized agreement route
    agreements_dir = os.path.join(uploads_root, 'agreements')
    if filepath.startswith(agreements_dir + os.sep):
        abort(403)
    if os.path.exists(filepath):
        return send_file(filepath, as_attachment=True)
    abort(404)


def init_db():
    with app.app_context():
        db.create_all()
        
        admin = User.query.filter_by(email='admin@icpd.org').first()
        if not admin:
            admin = User(
                email='admin@icpd.org',
                name='Admin User',
                role='admin',
                status='active',
                terms_accepted=True
            )
            admin.set_password('admin123')
            admin.generate_referral_code()
            db.session.add(admin)
            db.session.commit()
        
        if Resource.query.count() == 0:
            for template in RESOURCE_TEMPLATES:
                resource = Resource(
                    title=template['title'],
                    description=template['description'],
                    category=template['category'],
                    input_type=template['input_type'],
                    is_required=template['is_required'],
                    is_template=True
                )
                db.session.add(resource)
            db.session.commit()


if __name__ == '__main__':
    init_db()
    app.run(host='0.0.0.0', port=5000, debug=True)

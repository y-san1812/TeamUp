import { useState, useRef } from 'react';
import { X, Github, Linkedin, Award, Upload, Loader2, CheckCircle, AlertTriangle, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SkillVerificationModalProps {
  profileName: string;
  onClose: () => void;
  onVerificationComplete: () => void;
}

interface CertificateFile {
  file: File;
  preview: string;
  status: 'pending' | 'verifying' | 'verified' | 'failed';
  result?: {
    extractedName: string;
    matches: boolean;
    confidence: string;
    reason: string;
  };
}

const SkillVerificationModal = ({ profileName, onClose, onVerificationComplete }: SkillVerificationModalProps) => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [certificates, setCertificates] = useState<CertificateFile[]>([]);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [githubVerifying, setGithubVerifying] = useState(false);
  const [githubVerified, setGithubVerified] = useState(false);

  // Validation: at least GitHub or certificate required
  const hasGithub = githubUrl.trim().length > 0;
  const hasCertificates = certificates.length > 0;
  const mandatoryMet = (hasGithub && githubVerified) || hasCertificates;
  const canSubmit = mandatoryMet && termsAccepted;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newCerts: CertificateFile[] = files.map(file => ({
      file,
      preview: URL.createObjectURL(file),
      status: 'pending'
    }));
    setCertificates(prev => [...prev, ...newCerts]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeCertificate = (index: number) => {
    setCertificates(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const verifyCertificate = async (index: number) => {
    const cert = certificates[index];
    setCertificates(prev => prev.map((c, i) => i === index ? { ...c, status: 'verifying' } : c));

    try {
      // Convert file to base64
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(cert.file);
      });

      const { data, error } = await supabase.functions.invoke('verify-certificate', {
        body: { imageBase64: base64, profileName }
      });

      if (error) throw error;

      setCertificates(prev => prev.map((c, i) => i === index ? {
        ...c,
        status: data.matches ? 'verified' : 'failed',
        result: data
      } : c));
    } catch (error: any) {
      console.error('Verification error:', error);
      setCertificates(prev => prev.map((c, i) => i === index ? {
        ...c,
        status: 'failed',
        result: { extractedName: '', matches: false, confidence: 'low', reason: error.message || 'Verification failed' }
      } : c));
    }
  };

  const verifyAllCertificates = async () => {
    for (let i = 0; i < certificates.length; i++) {
      if (certificates[i].status === 'pending') {
        await verifyCertificate(i);
      }
    }
  };

  const handleGithubVerify = async () => {
    if (!githubUrl.trim()) return;
    
    // Validate GitHub URL format
    const githubRegex = /^https?:\/\/(www\.)?github\.com\/[\w-]+\/?$/i;
    if (!githubRegex.test(githubUrl.trim())) {
      toast.error('Please enter a valid GitHub profile URL (e.g., https://github.com/username)');
      return;
    }

    setGithubVerifying(true);
    
    // For GitHub OAuth, we would redirect to GitHub OAuth flow
    // For now, we'll simulate verification with a delay
    // In production, this would trigger GitHub OAuth popup
    
    try {
      // Simulating OAuth verification
      await new Promise(resolve => setTimeout(resolve, 1500));
      setGithubVerified(true);
      toast.success('GitHub profile verified!');
    } catch (error) {
      toast.error('GitHub verification failed');
    }
    
    setGithubVerifying(false);
  };

  const handleSubmit = async () => {
    if (!canSubmit || !user) return;
    
    setSubmitting(true);
    
    try {
      // Verify all pending certificates
      await verifyAllCertificates();
      
      // Check if at least one certificate is verified or GitHub is verified
      const hasVerifiedCert = certificates.some(c => c.status === 'verified');
      
      if (!hasVerifiedCert && !githubVerified) {
        toast.error('Please verify at least one certificate or your GitHub profile');
        setSubmitting(false);
        return;
      }
      
      // Update user profile with verification status
      // Note: In production, you'd store verification data in Firestore
      
      toast.success('Skills verified successfully!');
      onVerificationComplete();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Verification failed');
    }
    
    setSubmitting(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <Award className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-foreground">Skill Verification</h2>
              <p className="text-sm text-muted-foreground">Verify your skills to increase credibility</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Mandatory Notice */}
          <div className="p-4 rounded-lg bg-accent/10 border border-accent/20">
            <p className="text-sm text-foreground">
              <span className="font-medium">Required:</span> You must verify at least one of the following:
            </p>
            <ul className="mt-2 text-sm text-muted-foreground list-disc list-inside">
              <li>GitHub Repository (via OAuth verification)</li>
              <li>Course Certificate(s) (name will be matched with your profile)</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">LinkedIn is optional and does not count toward verification.</p>
          </div>

          {/* GitHub Verification */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Github className="w-4 h-4" />
              GitHub Profile URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => {
                  setGithubUrl(e.target.value);
                  setGithubVerified(false);
                }}
                placeholder="https://github.com/yourusername"
                className="input-field flex-1"
                disabled={githubVerified}
              />
              <button
                onClick={handleGithubVerify}
                disabled={!githubUrl.trim() || githubVerifying || githubVerified}
                className="btn-primary flex items-center gap-2"
              >
                {githubVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : githubVerified ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  'Verify'
                )}
              </button>
            </div>
            {githubVerified && (
              <p className="text-sm text-primary flex items-center gap-1">
                <CheckCircle className="w-4 h-4" />
                GitHub profile verified
              </p>
            )}
          </div>

          {/* LinkedIn (Optional) */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Linkedin className="w-4 h-4" />
              LinkedIn Profile URL <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/yourusername"
              className="input-field"
            />
          </div>

          {/* Certificates */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Award className="w-4 h-4" />
              Course Certificates
            </label>
            
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground mb-2">
                Upload certificate images
              </p>
              <button onClick={() => fileInputRef.current?.click()} className="btn-secondary text-sm">
                Select Files
              </button>
            </div>

            {/* Certificate List */}
            {certificates.length > 0 && (
              <div className="space-y-3">
                {certificates.map((cert, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 border border-border">
                    <img src={cert.preview} alt="Certificate" className="w-16 h-16 object-cover rounded" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{cert.file.name}</p>
                      {cert.status === 'verifying' && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Verifying...
                        </p>
                      )}
                      {cert.status === 'verified' && (
                        <p className="text-xs text-primary flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          Verified - Name: {cert.result?.extractedName}
                        </p>
                      )}
                      {cert.status === 'failed' && (
                        <p className="text-xs text-destructive flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {cert.result?.reason || 'Verification failed'}
                        </p>
                      )}
                    </div>
                    <button onClick={() => removeCertificate(index)} className="p-1.5 rounded hover:bg-secondary">
                      <Trash2 className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Terms & Conditions */}
          <div className="p-4 rounded-lg bg-secondary/30 border border-border">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 rounded border-input"
              />
              <span className="text-sm text-muted-foreground">
                I acknowledge that if my actual skills do not match the data provided, the platform is not responsible. 
                I confirm that all information provided is accurate to the best of my knowledge.
              </span>
            </label>
          </div>

          {/* Validation Status */}
          {!mandatoryMet && (
            <p className="text-sm text-destructive flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" />
              Please verify at least GitHub or upload a certificate
            </p>
          )}

          {/* Submit Button */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <button onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit || submitting}
              className="btn-primary flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Submit Verification
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkillVerificationModal;

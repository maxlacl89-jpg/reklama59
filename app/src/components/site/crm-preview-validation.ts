import { installCrmValidation } from './crm-validation'

// Runs in the sandboxed preview document. The parent cannot access this DOM.
installCrmValidation(document)

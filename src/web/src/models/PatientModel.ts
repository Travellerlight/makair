import type { PatientParameters } from '../types';

/**
 * Validation result for patient parameters
 */
export interface PatientValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  warnings: Record<string, string>;
}

/**
 * Parameters for ideal body weight calculation
 */
export interface IdealBodyWeightParams {
  height: number; // cm
  gender: 'male' | 'female';
}

/**
 * Lung mechanics estimates based on patient parameters
 */
export interface LungMechanicsEstimate {
  expectedCompliance: { min: number; max: number }; // mL/cmH2O
  expectedResistance: { min: number; max: number }; // cmH2O/(L/s)
  recommendedTidalVolume: { min: number; max: number }; // mL
  recommendedPEEP: { min: number; max: number }; // cmH2O
  recommendedRespiratoryRate: { min: number; max: number }; // breaths/min
}

/**
 * Patient parameter constraints
 */
export const PATIENT_CONSTRAINTS = {
  height: { min: 100, max: 220, unit: 'cm' },
  weight: { min: 20, max: 300, unit: 'kg' },
  age: { min: 18, max: 120, unit: 'years' },
} as const;

/**
 * Ventilation recommendations based on lung protective strategies
 */
export const VENTILATION_RECOMMENDATIONS = {
  tidalVolumePerKg: { min: 6, max: 8 }, // mL/kg IBW for ARDS
  respiratoryRate: { min: 12, max: 20 },
  peepMin: 5,
  plateauPressureMax: 30,
  drivingPressureMax: 15,
} as const;

/**
 * PatientModel class for managing patient data with validation
 */
export class PatientModel {
  private currentPatient: PatientParameters | null = null;

  /**
   * Calculate Ideal Body Weight using Devine formula
   * IBW (kg) for males: 50 + 2.3 × (height in inches − 60)
   * IBW (kg) for females: 45.5 + 2.3 × (height in inches − 60)
   */
  calculateIdealBodyWeight(params: IdealBodyWeightParams): number {
    const { height, gender } = params;
    const heightInches = height / 2.54;
    const baseWeight = gender === 'male' ? 50 : 45.5;
    const ibw = baseWeight + 2.3 * (heightInches - 60);
    return Math.max(ibw, 0);
  }

  /**
   * Calculate Predicted Body Weight (ARDSNet formula)
   * Same as IBW but commonly used in ARDS protocols
   */
  calculatePredictedBodyWeight(params: IdealBodyWeightParams): number {
    return this.calculateIdealBodyWeight(params);
  }

  /**
   * Calculate Body Mass Index
   */
  calculateBMI(height: number, weight: number): number {
    const heightM = height / 100;
    if (heightM <= 0) return 0;
    return weight / (heightM * heightM);
  }

  /**
   * Get BMI category
   */
  getBMICategory(bmi: number): string {
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Normal';
    if (bmi < 30) return 'Overweight';
    if (bmi < 35) return 'Obese Class I';
    if (bmi < 40) return 'Obese Class II';
    return 'Obese Class III';
  }

  /**
   * Validate patient parameters
   */
  validatePatient(params: Partial<PatientParameters>): PatientValidationResult {
    const errors: Record<string, string> = {};
    const warnings: Record<string, string> = {};

    // Height validation
    if (params.height !== undefined) {
      if (params.height < PATIENT_CONSTRAINTS.height.min) {
        errors.height = `Height must be at least ${PATIENT_CONSTRAINTS.height.min} cm`;
      } else if (params.height > PATIENT_CONSTRAINTS.height.max) {
        errors.height = `Height must be less than ${PATIENT_CONSTRAINTS.height.max} cm`;
      }
    } else {
      errors.height = 'Height is required';
    }

    // Weight validation
    if (params.weight !== undefined) {
      if (params.weight < PATIENT_CONSTRAINTS.weight.min) {
        errors.weight = `Weight must be at least ${PATIENT_CONSTRAINTS.weight.min} kg`;
      } else if (params.weight > PATIENT_CONSTRAINTS.weight.max) {
        errors.weight = `Weight must be less than ${PATIENT_CONSTRAINTS.weight.max} kg`;
      }
    } else {
      errors.weight = 'Weight is required';
    }

    // Age validation
    if (params.age !== undefined) {
      if (params.age < PATIENT_CONSTRAINTS.age.min) {
        errors.age = `Age must be at least ${PATIENT_CONSTRAINTS.age.min} years (pediatric patients require different protocols)`;
      } else if (params.age > PATIENT_CONSTRAINTS.age.max) {
        warnings.age = 'Please verify patient age';
      }
    } else {
      errors.age = 'Age is required';
    }

    // Gender validation
    if (!params.gender) {
      errors.gender = 'Gender is required for IBW calculation';
    }

    // BMI warnings
    if (params.height && params.weight) {
      const bmi = this.calculateBMI(params.height, params.weight);
      if (bmi < 18.5) {
        warnings.bmi = 'Patient is underweight - consider nutritional assessment';
      } else if (bmi >= 35) {
        warnings.bmi = 'Severe obesity - may require adjusted ventilation parameters';
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Create a validated patient parameters object
   */
  createPatient(
    height: number,
    weight: number,
    gender: 'male' | 'female',
    age: number
  ): PatientParameters | null {
    const validation = this.validatePatient({ height, weight, gender, age });
    if (!validation.valid) {
      return null;
    }

    const ibw = this.calculateIdealBodyWeight({ height, gender });
    const pbw = this.calculatePredictedBodyWeight({ height, gender });

    return {
      height,
      weight,
      gender,
      age,
      idealBodyWeight: Math.round(ibw * 10) / 10,
      predictedBodyWeight: Math.round(pbw * 10) / 10,
    };
  }

  /**
   * Set the current patient
   */
  setPatient(patient: PatientParameters | null): PatientValidationResult | null {
    if (patient === null) {
      this.currentPatient = null;
      return null;
    }

    const validation = this.validatePatient(patient);
    if (validation.valid) {
      this.currentPatient = patient;
    }
    return validation;
  }

  /**
   * Get the current patient
   */
  getPatient(): PatientParameters | null {
    return this.currentPatient;
  }

  /**
   * Calculate lung protective ventilation recommendations
   */
  getLungProtectiveRecommendations(
    patient: PatientParameters
  ): LungMechanicsEstimate {
    const ibw = patient.idealBodyWeight;
    const { tidalVolumePerKg, respiratoryRate, peepMin } =
      VENTILATION_RECOMMENDATIONS;

    // Tidal volume based on IBW (6-8 mL/kg)
    const tvMin = Math.round(ibw * tidalVolumePerKg.min);
    const tvMax = Math.round(ibw * tidalVolumePerKg.max);

    // Estimated compliance for normal vs ARDS lungs
    const isElderly = patient.age > 70;
    const complianceAdjustment = isElderly ? 0.8 : 1.0;

    return {
      expectedCompliance: {
        min: Math.round(30 * complianceAdjustment), // ARDS range
        max: Math.round(80 * complianceAdjustment), // Normal range
      },
      expectedResistance: {
        min: 5,
        max: 15,
      },
      recommendedTidalVolume: {
        min: tvMin,
        max: tvMax,
      },
      recommendedPEEP: {
        min: peepMin,
        max: 15, // Higher PEEP for ARDS, lower for other conditions
      },
      recommendedRespiratoryRate: {
        min: respiratoryRate.min,
        max: respiratoryRate.max,
      },
    };
  }

  /**
   * Calculate minute ventilation requirement
   */
  calculateMinuteVentilation(
    tidalVolume: number,
    respiratoryRate: number
  ): number {
    return (tidalVolume * respiratoryRate) / 1000; // Return in L/min
  }

  /**
   * Check if tidal volume is within lung protective range
   */
  isTidalVolumeLungProtective(
    tidalVolume: number,
    patient: PatientParameters
  ): { safe: boolean; mlPerKg: number; message: string } {
    const mlPerKg = tidalVolume / patient.idealBodyWeight;
    const { tidalVolumePerKg } = VENTILATION_RECOMMENDATIONS;

    if (mlPerKg < tidalVolumePerKg.min) {
      return {
        safe: false,
        mlPerKg,
        message: `Tidal volume may be too low (${mlPerKg.toFixed(1)} mL/kg IBW)`,
      };
    }

    if (mlPerKg > tidalVolumePerKg.max) {
      return {
        safe: false,
        mlPerKg,
        message: `Tidal volume exceeds lung protective limit (${mlPerKg.toFixed(1)} mL/kg IBW > ${tidalVolumePerKg.max} mL/kg)`,
      };
    }

    return {
      safe: true,
      mlPerKg,
      message: `Tidal volume within lung protective range (${mlPerKg.toFixed(1)} mL/kg IBW)`,
    };
  }

  /**
   * Calculate driving pressure
   */
  calculateDrivingPressure(
    plateauPressure: number,
    peep: number
  ): { value: number; safe: boolean; message: string } {
    const drivingPressure = plateauPressure - peep;
    const maxDrivingPressure = VENTILATION_RECOMMENDATIONS.drivingPressureMax;

    return {
      value: drivingPressure,
      safe: drivingPressure <= maxDrivingPressure,
      message:
        drivingPressure <= maxDrivingPressure
          ? `Driving pressure acceptable (${drivingPressure} cmH2O)`
          : `Driving pressure too high (${drivingPressure} cmH2O > ${maxDrivingPressure} cmH2O)`,
    };
  }

  /**
   * Get recommended FiO2 based on target SpO2
   */
  getRecommendedFiO2(
    currentSpO2: number,
    currentFiO2: number,
    targetSpO2: { min: number; max: number } = { min: 92, max: 96 }
  ): { fio2: number; action: string } {
    if (currentSpO2 >= targetSpO2.min && currentSpO2 <= targetSpO2.max) {
      return { fio2: currentFiO2, action: 'Maintain current FiO2' };
    }

    if (currentSpO2 < targetSpO2.min) {
      const newFiO2 = Math.min(1.0, currentFiO2 + 0.1);
      return { fio2: newFiO2, action: 'Consider increasing FiO2' };
    }

    if (currentSpO2 > targetSpO2.max && currentFiO2 > 0.4) {
      const newFiO2 = Math.max(0.21, currentFiO2 - 0.05);
      return { fio2: newFiO2, action: 'Consider weaning FiO2' };
    }

    return { fio2: currentFiO2, action: 'Monitor closely' };
  }

  /**
   * Clear current patient data
   */
  clear(): void {
    this.currentPatient = null;
  }
}

// Singleton instance
export const patientModel = new PatientModel();

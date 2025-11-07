import json
import joblib
import pandas as pd
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from data_preprocessor import preprocess_data

def main():
    # Load reports
    reports = {
        "Decision Tree": "models/hyperparam_tuning_report.json",
        "Random Forest": "models/random_forest_report.json",
        "Gradient Boosting": "models/gradient_boosting_report.json"
    }

    # Find winner based on lowest CV MSE
    best_model_name, best_report = None, None
    for name, path in reports.items():
        try:
            with open(path, 'r') as f:
                report = json.load(f)
            if best_report is None or report['best_cv_mse'] < best_report['best_cv_mse']:
                best_model_name, best_report = name, report
        except FileNotFoundError:
            continue

    if not best_model_name:
        print("❌ No model reports found. Run tuning scripts first.")
        return

    print(f"🏆 Final winner: {best_model_name} with CV MSE = {best_report['best_cv_mse']:.4f}")
    print(f"Using hyperparameters: {best_report['best_params']}")

    # Load full dataset
    df = pd.read_csv('data/training_data.csv')
    X, y = preprocess_data(df)
    print(f"Training final {best_model_name} on full dataset ({len(X)} samples).")

    # Initialize best model type
    if best_model_name == "Decision Tree":
        model = DecisionTreeRegressor(random_state=42, **best_report['best_params'])
    elif best_model_name == "Random Forest":
        model = RandomForestRegressor(random_state=42, **best_report['best_params'])
    elif best_model_name == "Gradient Boosting":
        model = GradientBoostingRegressor(random_state=42, **best_report['best_params'])
    else:
        print("❌ Unknown model type.")
        return

    # Train on full dataset
    model.fit(X, y)

    # Save final model
    joblib.dump(model, 'models/final_model.joblib')
    print("✅ Final model saved to models/final_model.joblib")

    # Save metadata
    metadata = {
        "final_model": best_model_name,
        "best_params": best_report['best_params'],
        "cv_mse": best_report['best_cv_mse']
    }
    with open('models/final_model_metadata.json', 'w') as f:
        json.dump(metadata, f, indent=2)
    print("✅ Metadata saved to models/final_model_metadata.json")

if __name__ == "__main__":
    main()

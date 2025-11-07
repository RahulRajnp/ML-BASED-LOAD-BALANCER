import json
import os

def load_report(path):
    if os.path.exists(path):
        with open(path, 'r') as f:
            return json.load(f)
    return None

def main():
    reports = {
        "Decision Tree": "models/hyperparam_tuning_report.json",
        "Random Forest": "models/random_forest_report.json",
        "Gradient Boosting": "models/gradient_boosting_report.json"
    }

    results = {}

    print("\n📊 Model Comparison Report\n" + "-"*40)
    for name, path in reports.items():
        report = load_report(path)
        if report:
            results[name] = report
            print(f"\n{name}:")
            print(f"  Best Params: {report['best_params']}")
            print(f"  CV MSE: {report['best_cv_mse']:.4f}")
            print(f"  Test MSE: {report['test_mse']:.4f}")
            print(f"  Test MAE: {report['test_mae']:.4f}")
            print(f"  Test R² : {report['test_r2']:.4f}")
        else:
            print(f"\n{name}: ❌ No report found at {path}")

    # Pick winner (lowest CV MSE)
    if results:
        best_model = min(results, key=lambda m: results[m]['best_cv_mse'])
        print("\n🏆 Best Model Based on Cross-Validation:")
        print(f"   {best_model} with CV MSE = {results[best_model]['best_cv_mse']:.4f}")
    else:
        print("\n❌ No models found for comparison.")

if __name__ == "__main__":
    main()

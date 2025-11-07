# model_cross_validation.py
import pandas as pd
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import cross_val_score
from sklearn.metrics import make_scorer, mean_squared_error, mean_absolute_error, r2_score
from data_preprocessor import preprocess_data

def main():
    # Load data
    df = pd.read_csv('data/training_data.csv')
    print("Data loaded successfully.")

    # Preprocess data
    X, y = preprocess_data(df)
    print("Data preprocessing completed.")

    # Initialize model
    model = DecisionTreeRegressor()

    # Choose number of folds
    cv_folds = [3, 5, 10]

    for cv in cv_folds:
        print(f"\n📊 Cross-Validation with {cv} folds:")

        # MSE
        mse_scores = cross_val_score(
            model, X, y, cv=cv, scoring='neg_mean_squared_error'
        )
        mse_scores = -mse_scores
        print(f"  MSE scores: {mse_scores}")
        print(f"  Average MSE: {mse_scores.mean():.2f}")

        # MAE
        mae_scores = cross_val_score(
            model, X, y, cv=cv, scoring='neg_mean_absolute_error'
        )
        mae_scores = -mae_scores
        print(f"  MAE scores: {mae_scores}")
        print(f"  Average MAE: {mae_scores.mean():.2f}")

        # R²
        r2_scores = cross_val_score(
            model, X, y, cv=cv, scoring='r2'
        )
        print(f"  R² scores: {r2_scores}")
        print(f"  Average R²: {r2_scores.mean():.2f}")

if __name__ == "__main__":
    main()

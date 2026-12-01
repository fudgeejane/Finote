import Styling from "../../theme/Styling";

function DurationInput({ label, value, onChange, disabled, errorId }) {
    const styles = Styling();
    return (
        <label className={`block text-sm font-medium ${styles.primaryText}`}>
            {label}
            <span className="mt-1.5 flex items-center gap-2 ">
                <input 
                    type="number" 
                    min="0" max="12" 
                    value={value.hours} 
                    onChange={(event) => onChange({ ...value, hours: event.target.value })} 
                    disabled={disabled} aria-describedby={errorId} 
                    className={`border w-full text-sm px-4 py-1.5 rounded-lg ${styles.input}`} 
                />
                <span className={`text-xs ${styles.secondaryText}`}>hours</span>
                <input 
                    type="number" 
                    min="0" 
                    max="59" 
                    value={value.minutes} 
                    onChange={(event) => onChange({ ...value, minutes: event.target.value })} 
                    disabled={disabled} 
                    aria-describedby={errorId} 
                    className={`border w-full text-sm px-4 py-1.5 rounded-lg ${styles.input}`} 
                />
                <span className={`text-xs ${styles.secondaryText}`}>minutes</span>
            </span>
        </label>
    );
}

export default function DurationSettings({ study, breakTime, onStudyChange, onBreakChange, errors, disabled }) {
    const styles = Styling();
    return (
        <div>
            <div className="my-6 flex flex-col gap-4">
                <div>
                    <DurationInput label="Study duration" value={study} onChange={onStudyChange} disabled={disabled} errorId="study-duration-error" />
                    {errors.study && <p id="study-duration-error" role="alert" className={`mt-1.5 text-xs ${styles.redText}`}>{errors.study}</p>}
                </div>
                <div>
                    <DurationInput label="Break duration" value={breakTime} onChange={onBreakChange} disabled={disabled} errorId="break-duration-error" />
                    {errors.break && <p id="break-duration-error" role="alert" className={`mt-1.5 text-xs ${styles.redText}`}>{errors.break}</p>}
                </div>
            </div>
            <p className={`mt-3 text-xs ${styles.secondaryText}`}>You can use minutes alone, or combine hours and minutes.</p>
        </div>
    );
}
